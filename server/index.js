import createApp from './app.js';

const PORT = process.env.PORT || 5000;
const CLIENT_URL = process.env.CLIENT_URL || 'http://localhost:5173';

const app = createApp();

app.listen(PORT, () => {
  console.log(`===============================================`);
  console.log(`🚀 SkillBridge AI Backend running on port ${PORT}`);
  console.log(`🔗 API Base: http://localhost:${PORT}/api`);
  console.log(`🌐 Allowed Origin: ${CLIENT_URL}`);
  console.log(`📁 Database Path: ${process.env.DATABASE_PATH || './db/data/skillbridge.db'}`);
  console.log(`===============================================`);
});

export default app;
