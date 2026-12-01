import {worker} from './worker.mjs';
Deno.serve(worker(name=>Deno.env.get(name)));
