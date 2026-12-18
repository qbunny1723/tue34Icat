// Universal stand-in for Three.js / DOM objects: any property, call or `new` returns another stub;
// assigned values are remembered; numeric coercion yields 0. Used only by the smoke test.
export function stub(name='stub') {
  const store=new Map();
  const fn=function(){};
  const p=new Proxy(fn,{
    get(_,k){ if(k===Symbol.toPrimitive) return ()=>0; if(k==='then') return undefined; if(k===Symbol.iterator) return function*(){};
      if(store.has(k)) return store.get(k); const c=stub(String(k)); store.set(k,c); return c; },
    set(_,k,v){ store.set(k,v); return true; },
    apply(){ return stub(name+'()'); },
    construct(){ return stub('new '+name); },
    has(){ return true; },
  });
  return p;
}
const THREE=stub('THREE');
export default THREE;
