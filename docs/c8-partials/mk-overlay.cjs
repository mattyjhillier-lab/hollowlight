// one-off: appends the C8 retireSummons overlay to core.json (CRLF kept)
const fs = require('fs');
const f = 'src/data/tree/core.json';
const t = fs.readFileSync(f, 'utf8');
const tomb = [
 ['gt_phantom_stampede','wf',0],['gt_dire_alpha','wf',1],['su_call','wf',2],['wf_lope','wf',3],['wf_bleed','wf',4],['wf_scent','wf',5],['wf_rend','wf',6],['wf_third','wf',7],['wf_hunt','wf',8],['wf_maul','wf',9],['wf_coat','wf',10],['wf_bite','wf',11],['wf_fang','wf',12],['gt_ghost_wolves','wf',13],['wf_kindling','wf',20],
 ['gt_raven_flock','rv',0],['gt_dive_bombers','rv',1],['gt_murder_storm','rv',2],['gt_spearhead','rv',3],['rv_talon','rv',4],['rv_quill','rv',5],['rv_wide','rv',6],['rv_glide','rv',7],['rv_eye','rv',8],['rv_watch','rv',9],['rv_oath','rv',10],['rv_wing','rv',11],['rv_kin','rv',12],['rv_beat','rv',13],['rv_peck','rv',14],['rv_kindling','rv',20],
 ['su_bond','core',3],['su_pot','core',28],['su_swift','core',29],['su_rush','core',30],['su_key','core',36]].map(([id, frag, idx]) => ({ id, frag, idx }));
const o = {
  _note: 'Companions v2 C8 tree step (docs/design/companions-v2.md s6). Read ONLY when the retire switch is on (balance.retireSummons, composeTree opts.retire): tree content version 7 = migration step 7 retireSummons (src/meta/migrations/tree-v7.js). Switch off = this block is never read (tree version 6, byte-identical).',
  version: 7,
  clusters: ['ghost_wolves', 'raven_flock'],
  retired: tomb,
  legacyDrop: ['su_call'],
  roads: { wf_way1: { to: 'tz_wind' }, rv_way1: { to: 'tz_wind' }, ww_way1: null, or_way1: { from: 'li_hoard' }, df_way1: { from: 'sp_dur' } },
  patch: {
    tz_marsh: { requires: ['li_vow'] },
    br_satchel: { requiresAny: ['li_regen', 'li_coin'] },
    br_almanac: { requiresAny: ['ma_cast', 'li_hearts'] },
    ma_key: { desc: 'KEYSTONE: magic +3%', excludes: null, effects: [{ weapon: '@magic', stat: 'power', pct: 3 }] },
  },
  orbits: { whirlwinds: { tier: 2, angle: 155 } },
  teaser: { node: { id: 'tz_wind', idx: 53, kind: 'teaser', name: 'Wind Spirit', desc: 'The wind spirit waits where the old pack ran.', branch: 'summoner', cost: { gold: 0 }, effects: [], teaser: true }, orbit: { tier: 2, angle: 155 }, givesWayTo: 'gt_whirlwinds' },
};
const body = JSON.stringify(o, null, 1).split('\n').map((l, i) => (i === 0 ? l : ' ' + l)).join('\r\n');
const end = t.lastIndexOf('\r\n}');
fs.writeFileSync(f, t.slice(0, end) + ',\r\n "retireSummons": ' + body + t.slice(end));
