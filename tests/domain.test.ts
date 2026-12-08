import {test} from 'node:test';
import assert from 'node:assert/strict';
import {addMonths,effectiveStatus} from '../server/domain.js';
for(const [start,months,end]of [['2026-01-31',1,'2026-02-28'],['2024-01-31',1,'2024-02-29'],['2026-12-15',3,'2027-03-15'],['2024-02-29',12,'2025-02-28']] as const)test('Календарный срок '+start+' + '+months,()=>assert.equal(addMonths(start,months),end));
test('Истечение в исключающую дату окончания',()=>assert.equal(effectiveStatus({status:'active',end_date:'2026-12-02'},'2026-12-02'),'expired'));
test('Отмена имеет приоритет над датой',()=>assert.equal(effectiveStatus({status:'cancelled',end_date:'2027-01-01'},'2026-12-02'),'cancelled'));
