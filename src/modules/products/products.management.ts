import express from 'express';

export const getAllProducts = async (req: express.Request, res: express.Response) => {
    res.send({data:[1,2,3,4]})

}