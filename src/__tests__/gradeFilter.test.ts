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
  it('strict isolation: never supplements other bands', () => {
    expect(filterByGrade(bank.slice(0,3),6).length).toBe(0);
    expect(filterByGrade(bank,3).every(q=>q.tier!=='master')).toBe(true);
  });
});
