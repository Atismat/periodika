import {createApp} from './app.js';
import {migrate,pool} from './db.js';
import {seed} from './seed.js';
await migrate();if(process.env.SEED_DEMO==='true')await seed();
const server=createApp().listen(Number(process.env.PORT||3000),()=>console.log('Периодика: http://localhost:'+(process.env.PORT||3000)));
const stop=()=>server.close(()=>void pool.end().then(()=>process.exit(0)));
process.on('SIGTERM',stop);process.on('SIGINT',stop);
