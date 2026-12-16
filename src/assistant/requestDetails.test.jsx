import {test,expect} from 'vitest';
import {requestDetailsError} from './requestDetails.mjs';
import {traceFlow,readFlowTrace} from './flowTrace.mjs';
test.each([
 [{email:'invalid'},'email'],
 [{email:'a@example.test',phone:'123'},'phone'],
 [{email:'a@example.test',externalOrder:true,orderReference:'A',customerName:'Test'},'order number'],
 [{email:'a@example.test',externalOrder:true,orderReference:'TEST-001',customerName:''},'order number'],
])('incomplete details cannot be treated as ready: %j',(input,part)=>expect(requestDetailsError(input)).toContain(part));
test('valid external details and optional empty phone are ready',()=>expect(requestDetailsError({email:'a@example.test',externalOrder:true,orderReference:'TEST-001',customerName:'Test'})).toBe(''));
test('diagnostics remain bounded and exclude arbitrary private fields',()=>{for(let i=0;i<160;i++)traceFlow('view_transition',{stage:'message_review',revision:i,email:'private@example.test',story:'private story',token:'secret'});const a=readFlowTrace();expect(a).toHaveLength(150);expect(JSON.stringify(a)).not.toMatch(/private|secret|@/);a[0].stage='changed';expect(readFlowTrace()[0].stage).toBe('message_review');});
