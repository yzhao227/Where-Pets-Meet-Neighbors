'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const trial=require('../miniprogram/friendship/trial');
test('each round has five pets and excludes the prior ten complete rounds including wraparound',()=>{
 for(const random of [()=>0,()=>0.999999,Math.random]){
  const deck=trial.createDeck(random),rounds=[];
  for(let n=0;n<100;n++){
   const cards=deck.cards();assert.equal(cards.length,5);
   const previous=rounds.slice(-10).flat();
   assert.equal(new Set(cards.map(x=>x.petId)).size,5);
   assert.equal(new Set(cards.map(x=>x.photo)).size,5);
   for(const card of cards){assert.ok(!previous.some(x=>x.petId===card.petId||x.photo===card.photo||x.name===card.name));assert.equal(card.imageCredits[0].licenseName,'CC0');assert.equal(card.ownerName,'示例主人');}
   rounds.push(cards);
  }
 }
});
test('trial pool uses distinct source images and preserves their existing credits without mutating catalogue',()=>{
 const cards=trial.createDeck(()=>0).cards();const snapshot=JSON.stringify(cards);
 cards[0].imageCredits[0].author='changed';cards[0].traits.push('changed');
 assert.equal(JSON.stringify(trial.createDeck(()=>0).cards()),snapshot);
});
test('all sixty profiles have different names, photos and source pages',()=>{
 let seed=31;const deck=trial.createDeck(()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296));
 const seen=new Map();for(let n=0;n<100;n++)for(const card of deck.cards())seen.set(card.petId,card);
 const cards=[...seen.values()];assert.equal(cards.length,60);
 for(const values of [cards.map(x=>x.name),cards.map(x=>x.photo),cards.map(x=>x.imageCredits[0].sourceUrl)])assert.equal(new Set(values).size,60);
});
test('warming the upcoming round does not consume history or change the next five pets',()=>{
 const deck=trial.createDeck(()=>0),warm=deck.peek();
 for(let i=0;i<20;i++)assert.deepEqual(deck.peek(),warm);
 warm[0].name='changed';const first=deck.cards();assert.notEqual(first[0].name,'changed');
 assert.deepEqual(deck.peek(),deck.peek());const next=deck.cards();
 for(const card of next)assert.ok(!first.some(x=>x.petId===card.petId));
});
test('trial uses smaller supported thumbnails while retaining original image credits',()=>{
 const cards=trial.createDeck(()=>0).cards();
 for(const card of cards){assert.match(card.photo,/\/500px-/);assert.notEqual(card.photo,card.imageCredits[0].imageUrl);assert.ok(card.imageCredits[0].sourceUrl);}
 const {cardPhoto}=require('../miniprogram/friendship/photo');
 assert.equal(cardPhoto('https://example.org/image.jpg'),'https://example.org/image.jpg');
});
test('every trial round mixes five warm-blooded pet categories and never recommends cold-blooded animals',()=>{
 const expected=['bird','cat','dog','rabbit','small-mammal'];
 for(const random of [()=>0,()=>0.999999,Math.random]){
  const deck=trial.createDeck(random);
  for(let n=0;n<100;n++)assert.deepEqual(deck.cards().map(card=>card.type).sort(),expected);
 }
});
