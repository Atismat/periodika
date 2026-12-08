import type pg from 'pg';
export class CatalogRepository {
 constructor(private q:Pick<pg.PoolClient,'query'>){}
 async list(search:string,kind:string,page:number){return (await this.q.query('SELECT * FROM publications WHERE active AND title ILIKE $1 AND ($2=\'\' OR kind=$2) ORDER BY id LIMIT 24 OFFSET $3',['%'+search+'%',kind,(page-1)*24])).rows;}
 async find(id:number,lock=false){return (await this.q.query('SELECT * FROM publications WHERE id=$1'+(lock?' FOR SHARE':''),[id])).rows[0];}
}
export class SubscriptionRepository {
 constructor(private q:Pick<pg.PoolClient,'query'>){}
 async find(id:number){return (await this.q.query("SELECT id,user_id,publication_id,address,start_date::text,end_date::text,status FROM subscriptions WHERE id=$1 FOR UPDATE",[id])).rows[0];}
 async list(owner:number){return (await this.q.query("SELECT s.id,s.user_id,s.publication_id,s.address,s.start_date::text,s.end_date::text,s.status,p.title,p.kind,p.price,COALESCE((SELECT sum(amount)::integer FROM subscription_events e WHERE e.subscription_id=s.id),0) AS total FROM subscriptions s JOIN publications p ON p.id=s.publication_id WHERE user_id=$1 ORDER BY s.id DESC",[owner])).rows;}
 async events(id:number){return (await this.q.query('SELECT * FROM subscription_events WHERE subscription_id=$1 ORDER BY id',[id])).rows;}
}
