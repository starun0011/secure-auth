import { randomBytes } from "crypto";

export async function generateKey(){
    return randomBytes(32).toString('hex');
}