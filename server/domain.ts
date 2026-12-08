export class AppError extends Error {constructor(public status:number,message:string){super(message);}}
export function addMonths(iso:string,months:number){
 const [y,m,d]=iso.split('-').map(Number);const first=new Date(Date.UTC(y,m-1+months,1));
 const last=new Date(Date.UTC(first.getUTCFullYear(),first.getUTCMonth()+1,0)).getUTCDate();
 return new Date(Date.UTC(first.getUTCFullYear(),first.getUTCMonth(),Math.min(d,last))).toISOString().slice(0,10);
}
export function today(){return new Date().toISOString().slice(0,10);}
export function effectiveStatus(s:{status:string,end_date:string},date=today()){return s.status==='cancelled'?'cancelled':s.end_date<=date?'expired':'active';}
