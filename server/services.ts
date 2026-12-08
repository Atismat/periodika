import {createHash} from 'node:crypto';
import {transaction} from './db.js';
import {CatalogRepository,SubscriptionRepository} from './repositories.js';
import {addMonths,AppError,today} from './domain.js';
type Command={action:'create'|'renew'|'cancel',id?:number,publicationId?:number,months?:number,address?:string};
export class SubscriptionService {
 async execute(userId:number,key:string,command:Command){return transaction(async q=>{
  const fingerprint=createHash('sha256').update(JSON.stringify(command)).digest('hex');
  await q.query('SELECT pg_advisory_xact_lock(hashtext($1))',[userId+':'+key]);
  const previous=(await q.query('SELECT * FROM commands WHERE user_id=$1 AND command_key=$2',[userId,key])).rows[0];
  if(previous){if(previous.fingerprint!==fingerprint)throw new AppError(409,'Ключ запроса уже использован для другой операции');return previous.response;}
  const repo=new SubscriptionRepository(q),catalog=new CatalogRepository(q);let sub;
  if(command.action==='create'){
   await q.query('SELECT id FROM users WHERE id=$1 FOR UPDATE',[userId]);
   const pub=await catalog.find(command.publicationId!,true);
   if(!pub||!pub.active)throw new AppError(404,'Издание недоступно');
   const existing=await q.query("SELECT id,end_date::text FROM subscriptions WHERE user_id=$1 AND publication_id=$2 AND status='active'",[userId,pub.id]);
   if(existing.rowCount)throw new AppError(409,'Подписка уже существует. Используйте продление');
   const start=today(),end=addMonths(start,command.months!);
   sub=(await q.query('INSERT INTO subscriptions(user_id,publication_id,address,start_date,end_date) VALUES($1,$2,$3,$4,$5) RETURNING id',[userId,pub.id,command.address,start,end])).rows[0];
   await q.query("INSERT INTO subscription_events(subscription_id,kind,months,unit_price,amount) VALUES($1,'created',$2,$3,$4)",[sub.id,command.months,pub.price,pub.price*command.months!]);
  }else{
   sub=await repo.find(command.id!);
   if(!sub||sub.user_id!==userId)throw new AppError(404,'Подписка не найдена');
   if(sub.status==='cancelled'&&command.action==='renew')throw new AppError(409,'Отменённую подписку нельзя продлить');
   if(command.action==='renew'){
    const pub=await catalog.find(sub.publication_id,true);
    if(!pub.active)throw new AppError(409,'Издание снято с продажи');
    const end=addMonths(sub.end_date>today()?sub.end_date:today(),command.months!);
    await q.query('UPDATE subscriptions SET end_date=$1 WHERE id=$2',[end,sub.id]);
    await q.query("INSERT INTO subscription_events(subscription_id,kind,months,unit_price,amount) VALUES($1,'renewed',$2,$3,$4)",[sub.id,command.months,pub.price,pub.price*command.months!]);
   }else if(sub.status!=='cancelled'){
    await q.query("UPDATE subscriptions SET status='cancelled' WHERE id=$1",[sub.id]);
    await q.query("INSERT INTO subscription_events(subscription_id,kind,months,unit_price,amount) VALUES($1,'cancelled',0,0,0)",[sub.id]);
   }
  }
  const result=await repo.find(sub.id);
  await q.query('INSERT INTO commands(user_id,command_key,fingerprint,response) VALUES($1,$2,$3,$4)',[userId,key,fingerprint,JSON.stringify(result)]);
  return result;
 });}
}
