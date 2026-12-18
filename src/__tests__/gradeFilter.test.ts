import { describe, expect, it } from 'vitest';
import { filterByGrade } from '../core/account/gradeFilter';
const bank = [
  ...Array.from({length:12},(_,i)=>({id:`s${i}`,tier:'starter'})),
  ...Array.from({length:12},(_,i)=>({id:`m${i}`,tier:'medium'})),
  ...Array.from({length:12},(_,i)=>({id:`x${i}`,tier:'master'})),
];
describe('grade filter', () => {
  it('low grade excludes master, high excludes starter', () => {
    expect(filterByGrade(bank,1).every(q=>q.tier!=='master')).toBe(true);
    expect(filterByGrade(bank,6).every(q=>q.tier!=='starter')).toBe(true);
  });
  it('supplements when in-band insufficient and showAll returns all', () => {
    expect(filterByGrade(bank.slice(0,3),6,10).length).toBe(3);
    expect(filterByGrade(bank,1,10,true).length).toBe(36);
  });
});
