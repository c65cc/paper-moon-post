// Turn-based combat engine. DOM-free: the renderer subscribes via hooks.fx.
// Rules that make Paper Moon Post itself:
//  - POSTMARK CHAIN: every 3rd card played in a turn draws 1 and banks
//    +1 Energy for next turn. Sequencing cheap cards matters.
//  - ADDRESSED: DELIVERY cards deal +50% to Addressed enemies.
//  - SEALED cards are overpowered but shuffle Junk Mail into your discard.
import { CARDS } from './cards.js';
import { rollIntent } from './enemies.js';

export class Combat {
  constructor(run, enemies, rng, hooks = {}) {
    this.run = run; this.enemies = enemies; this.rng = rng; this.hooks = hooks;
    this.block = 0; this.energy = 3; this.maxEnergy = 3; this.turn = 0;
    this.hand = []; this.drawPile = []; this.discardPile = []; this.exhaustPile = [];
    this.powers = {}; this.chain = 0; this.pendingEnergy = 0;
    this.phase = 'player'; this.enemyQueue = []; this.firstAttackDone = false;
    this.cardsPlayed = 0; this.damageDealt = 0;
    this.pst = { strength: 0, weak: 0, vulnerable: 0, frail: 0 };
  }
  fx(type, data = {}) { if (this.hooks.fx) this.hooks.fx(type, data); }
  hasRelic(id) { return this.run.relics.includes(id); }
  alive() { return this.enemies.filter(e => !e.dead); }

  start() {
    this.drawPile = this.rng.shuffle(this.run.deck.map(c => ({ ...c })));
    if (this.hasRelic('crane_charm')) this.block += 8;
    if (this.hasRelic('brass_posthorn') && this.alive().length) {
      const e = this.rng.pick(this.alive()); e.st.addressed = 1;
      this.fx('status', { enemy: e, text: 'ADDRESSED' });
    }
    for (const e of this.enemies) rollIntent(e, this.rng);
    this.beginTurn(true);
  }

  beginTurn(first = false) {
    this.turn++;
    this.phase = 'player';
    this.chain = 0;
    if (!first) this.block = 0;
    this.energy = this.maxEnergy + this.pendingEnergy + (this.powers.energy || 0);
    if (first && this.hasRelic('moon_wax_seal')) this.energy += 1;
    this.pendingEnergy = 0;
    let drawN = 5 + (this.powers.draw || 0);
    if (first && this.hasRelic('express_boots')) drawN += 2;
    this.draw(drawN);
    this.fx('banner', { text: first ? 'Deliver or be returned!' : `Turn ${this.turn}` });
  }

  draw(n) {
    for (let i = 0; i < n; i++) {
      if (!this.drawPile.length) {
        if (!this.discardPile.length) return;
        this.drawPile = this.rng.shuffle(this.discardPile);
        this.discardPile = [];
        this.fx('shuffle', {});
      }
      if (this.hand.length >= 10) { this.discardPile.push(this.drawPile.pop()); continue; }
      this.hand.push(this.drawPile.pop());
    }
    this.fx('draw', {});
  }

  // ---- card effect API (passed to card definitions) ----
  api() {
    const c = this;
    return {
      dmg: (t, n, opts) => c.dealDamage(t, n, opts),
      dmgAll: n => { let killed = false; for (const e of [...c.alive()]) killed = c.dealDamage(e, n) || killed; return killed; },
      block: n => c.gainBlock(n),
      draw: n => c.draw(n),
      energy: n => { c.energy += n; c.fx('energy', {}); },
      status: (t, kind, n) => { if (t && !t.dead) { t.st[kind] = (t.st[kind] || 0) + n; c.fx('status', { enemy: t, text: kind.toUpperCase() }); } },
      statusAll: (kind, n) => { for (const e of c.alive()) { e.st[kind] = (e.st[kind] || 0) + n; c.fx('status', { enemy: e, text: kind.toUpperCase() }); } },
      selfStatus: (kind, n) => { c.pst[kind] += n; c.fx('status', { player: true, text: kind.toUpperCase() + ' +' + n }); },
      cleanse: () => { c.pst.frail = 0; c.pst.weak = 0; },
      heal: n => c.heal(n),
      gold: n => { c.run.gold += n; c.fx('gold', { amt: n }); },
      power: (kind, n) => { c.powers[kind] = (c.powers[kind] || 0) + n; c.fx('power', { kind }); },
      chainCount: () => c.chain,
      relicCount: () => c.run.relics.length,
    };
  }

  gainBlock(n) {
    const amt = this.pst.frail > 0 ? Math.floor(n * 0.75) : n;
    this.block += amt;
    this.fx('block', { amt });
  }
  heal(n) {
    const before = this.run.hp;
    this.run.hp = Math.min(this.run.maxHp, this.run.hp + n);
    if (this.run.hp > before) this.fx('heal', { amt: this.run.hp - before });
  }

  dealDamage(e, base, opts = {}) {
    if (!e || e.dead) return false;
    let n = base + this.pst.strength;
    if (opts.delivery && this.hasRelic('red_ribbon')) n += 3;
    if (this.pst.weak > 0) n = Math.floor(n * 0.75);
    if (opts.delivery && e.st.addressed > 0) n = Math.floor(n * 1.5);
    if (e.st.vulnerable > 0) n = Math.floor(n * 1.5);
    n = Math.max(0, n);
    const absorbed = Math.min(e.block, n);
    e.block -= absorbed;
    const hpDmg = n - absorbed;
    e.hp -= hpDmg;
    this.damageDealt += hpDmg;
    e.flash = 1;
    this.fx('dmg', { enemy: e, amt: hpDmg, blocked: absorbed, delivery: !!opts.delivery });
    if (this.powers.inkwell && !opts.noInk) e.st.ink += this.powers.inkwell;
    if (!this.firstAttackDone && this.hasRelic('ink_bottle')) { e.st.ink += 4; }
    this.firstAttackDone = true;
    if (e.hp <= 0 && !e.dead) { this.kill(e); return true; }
    if (e.boss && e.phase === 1 && e.hp <= e.maxHp / 2 && e.phase2) {
      e.phase = 2; rollIntent(e, this.rng);
      this.fx('banner', { text: `${e.name} is enraged!` });
      this.fx('phase2', { enemy: e });
    }
    return false;
  }

  kill(e) {
    e.dead = true; e.hp = 0;
    this.run.stats.kills++;
    this.fx('death', { enemy: e });
    if (this.alive().length === 0) { this.phase = 'won'; this.fx('won', {}); }
  }

  canPlay(card) {
    const def = CARDS[card.id];
    return this.phase === 'player' && def.cost >= 0 && def.cost <= this.energy;
  }

  playCard(handIdx, target) {
    const card = this.hand[handIdx];
    if (!card || !this.canPlay(card)) return false;
    const def = CARDS[card.id];
    this.hand.splice(handIdx, 1);
    this.energy -= def.cost;
    this.chain++;
    this.cardsPlayed++;
    this.run.stats.cardsPlayed++;
    this.fx('play', { card, def, target });
    def.fx(this.api(), target, card.up);
    if (def.sealed) {
      this.discardPile.push({ id: 'junk_mail', up: false });
      this.fx('junk', {});
    }
    if (def.type === 'power' || def.exhaust) this.exhaustPile.push(card);
    else this.discardPile.push(card);
    // Postmark Chain trigger.
    const every = this.powers.postmarkFast ? 2 : 3;
    if (this.chain % every === 0 && this.phase === 'player') {
      this.pendingEnergy += 1;
      this.draw(1);
      const blk = (this.powers.postmarkBlock || 0) + (this.hasRelic('chain_charm') ? 5 : 0);
      if (blk) this.gainBlock(blk);
      this.fx('postmark', { chain: this.chain });
    }
    if (this.powers.express && this.chain === 1) this.draw(this.powers.express);
    return true;
  }

  useStamp(idx) {
    const id = this.run.stamps[idx];
    if (!id || this.phase !== 'player') return false;
    this.run.stamps[idx] = null;
    const api = this.api();
    if (id === 'swift_stamp') api.energy(2);
    else if (id === 'ink_stamp') api.statusAll('ink', 6);
    else if (id === 'shield_stamp') api.block(12);
    else if (id === 'moon_stamp') api.draw(3);
    else if (id === 'heart_stamp') api.heal(14);
    else if (id === 'address_stamp') { api.statusAll('addressed', 1); api.statusAll('vulnerable', 2); }
    this.fx('stamp', { id });
    return true;
  }

  endTurn() {
    if (this.phase !== 'player') return;
    // Junk exhausts itself; everything else is discarded.
    for (const card of this.hand) {
      if (card.id === 'junk_mail') this.exhaustPile.push(card);
      else this.discardPile.push(card);
    }
    this.hand = [];
    if (this.powers.crane && this.alive().length) {
      const e = this.rng.pick(this.alive());
      this.fx('crane', { enemy: e });
      this.dealDamage(e, this.powers.crane, { noInk: true });
      if (this.phase === 'won') return;
    }
    this.phase = 'enemy';
    this.enemyQueue = [...this.alive()];
    this.fx('enemyTurn', {});
  }

  // One enemy acts. Renderer calls this on a timer for readable pacing.
  enemyStep() {
    const e = this.enemyQueue.shift();
    if (!e) { this.finishEnemyTurn(); return false; }
    if (e.dead) return true;
    e.block = 0;
    if (e.st.ink > 0) {
      e.hp -= e.st.ink;
      this.fx('ink', { enemy: e, amt: e.st.ink });
      e.st.ink = Math.max(0, e.st.ink - 1);
      if (e.hp <= 0) { this.kill(e); return this.phase !== 'won'; }
    }
    const m = e.intent;
    e.lunge = 1;
    this.fx('enemyAct', { enemy: e, move: m });
    if (m.kind === 'attack' || m.kind === 'multi') {
      for (let i = 0; i < (m.hits || 1); i++) this.hurtPlayer(m.dmg + e.st.strength, e);
    } else if (m.kind === 'block') { e.block += m.amt; this.fx('eblock', { enemy: e, amt: m.amt }); }
    else if (m.kind === 'buff') { e.st.strength += m.amt; this.fx('status', { enemy: e, text: 'STR +' + m.amt }); }
    else if (m.kind === 'debuff') { this.pst[m.status] += m.amt; this.fx('status', { player: true, text: m.status.toUpperCase() }); }
    else if (m.kind === 'junk') {
      for (let i = 0; i < m.amt; i++) this.discardPile.push({ id: 'soggy_letter', up: false });
      this.fx('junk', { enemy: e });
    } else if (m.kind === 'heal') {
      e.hp = Math.min(e.maxHp, e.hp + m.amt);
      this.fx('eheal', { enemy: e, amt: m.amt });
    }
    if (e.st.vulnerable > 0) e.st.vulnerable--;
    if (e.st.weak > 0) e.st.weak--;
    rollIntent(e, this.rng);
    if (this.run.hp <= 0) { this.phase = 'lost'; this.fx('lost', {}); return false; }
    return true;
  }

  hurtPlayer(base, source) {
    let n = base;
    if (source && source.st.weak > 0) n = Math.floor(n * 0.75);
    if (this.pst.vulnerable > 0) n = Math.floor(n * 1.5);
    n = Math.max(0, Math.round(n * (this.run.dmgMul || 1)));
    const absorbed = Math.min(this.block, n);
    this.block -= absorbed;
    const hpDmg = n - absorbed;
    this.run.hp -= hpDmg;
    this.fx('hurt', { amt: hpDmg, blocked: absorbed });
    if (this.powers.thorns && source && !source.dead) {
      source.hp -= this.powers.thorns;
      this.fx('dmg', { enemy: source, amt: this.powers.thorns });
      if (source.hp <= 0) this.kill(source);
    }
  }

  finishEnemyTurn() {
    if (this.phase === 'won' || this.phase === 'lost') return;
    for (const k of ['weak', 'vulnerable', 'frail']) if (this.pst[k] > 0) this.pst[k]--;
    this.beginTurn(false);
  }
}
