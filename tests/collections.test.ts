import {describe,it,expect} from 'vitest';import {collectionMembers} from '../src/domain/collections';
describe('collections',()=>{it('conserve les références uniques et valides',()=>expect(collectionMembers(['b','a','b','missing'],['a','b'])).toEqual(['b','a']));});
