import { paymentCollection } from "./payments.interface.ts"
const loadAllPayments=async()=>{
    const cursor= paymentCollection.find({});
    const results=await cursor.toArray();
    return results;

}
export default{
    loadAllPayments
}   