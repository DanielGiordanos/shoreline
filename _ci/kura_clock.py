"""Kura's checks run on a fixed day. Their pretend hospital (fixtures/kura_seed.json) was made on Dec 11 2026, and what Kura
shows depends on how old it is (weeks, 30 days, expiry). So "now" is Tuesday Dec 22 2026, noon in New York, when each
context opens, and the clock runs on from there: in the page, and in the worker where Kura's engine runs."""
import time
START_MS = 1797958800000   # 2026-12-22T17:00:00Z

async def kura_clock(ctx):
    off = START_MS - int(time.time() * 1000)
    js = ("(()=>{const D=Date,o=%d;class F extends D{constructor(...a){a.length?super(...a):super(D.now()+o);}static now(){return D.now()+o;}}"
          "globalThis.Date=new Proxy(F,{apply:()=>new F().toString()});})();\n" % off)
    await ctx.add_init_script(js)
    async def worker(r):
        got = await r.fetch()
        await r.fulfill(response=got, body=js + await got.text())
    await ctx.route('**/kura/src/web/engine-worker.js*', worker)
