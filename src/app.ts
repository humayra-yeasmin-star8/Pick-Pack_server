import cors from 'cors';
import express, { type Express, type Request, type Response } from 'express';
import router from './modules/routes/index.ts';


const app: Express = express();

app.use(cors());
app.use('/api/v1',router);

app.get('/', (req: Request, res: Response) => {
  res.send('Hello tumpa World!');
});

// app.listen(port, () => {
//   console.log(`Example app listening on port ${port}`);
// });
export default app;