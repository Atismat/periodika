import {pool,migrate} from './db.js';
import {hashPassword} from './security.js';
export async function seed(){
 for(const [email,name,role]of [['reader@example.test','Артём Панов','reader'],['admin@example.test','Администратор','admin']])await pool.query('INSERT INTO users(email,name,role,password_hash) VALUES($1,$2,$3,$4) ON CONFLICT(email) DO NOTHING',[email,name,role,await hashPassword('Periodika2026!')]);
 const items=[['Наука рядом','magazine','Наука','Открытия, исследования и технологии понятным языком.',39000],['Городская неделя','newspaper','Общество','События города, культура и люди. Еженедельная газета.',18000],['Путешествия и мир','magazine','Путешествия','Маршруты, история мест и заметки путешественников.',45000],['Техника сегодня','magazine','Технологии','Инженерные решения, цифровые инструменты и новые идеи.',42000],['Литературный круг','magazine','Культура','Современная проза, беседы с авторами и книжные обзоры.',32000],['Деловое утро','newspaper','Экономика','Новости экономики, предпринимательства и деловой среды.',24000]];
 if(!(await pool.query('SELECT 1 FROM publications LIMIT 1')).rowCount)for(const p of items)await pool.query('INSERT INTO publications(title,kind,category,description,price) VALUES($1,$2,$3,$4,$5)',p);
}
if(process.argv[1]?.endsWith('seed.ts')){await migrate();await seed();await pool.end();}
