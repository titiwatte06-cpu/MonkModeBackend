import express from 'express';
import cors from 'cors';
import activitiesRoutes from './routes/activities.routes.js';

const app = express();

app.use(cors());
app.use(express.json());

app.use('/api', activitiesRoutes);

export default app;
