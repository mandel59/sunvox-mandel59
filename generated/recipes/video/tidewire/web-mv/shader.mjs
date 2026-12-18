import assert from 'node:assert/strict';

export function printShader(film){
  const frag=film.replace('#version 330','#version 300 es\nprecision highp float;\nprecision highp int;')
    .replace('0.85+z).rgb','max(0.,0.85+z+view.z)).rgb')
    .replace('/res,1.).rgb','/res,max(0.,1.+view.z)).rgb')
    .replace('4.+lod).rgb','max(0.,5.+view.z)).rgb')
    .replace('6.+lod).rgb','max(0.,7.+view.z)).rgb');
  assert.equal(frag.match(/view\.z/g)?.length,4);
  return frag;
}
