import {createInkHandler} from './handler.mjs';

Deno.serve(createInkHandler({env:(name:string)=>Deno.env.get(name)}));
