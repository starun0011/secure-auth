import { resolveMx } from "dns/promises";

export async function emailValidator(email:string) {
    try {
        const domain = email.split('@')[1];
        const mx = await resolveMx(domain);
        return mx.length >0;

    } catch (error) {
        return false;
    }
}