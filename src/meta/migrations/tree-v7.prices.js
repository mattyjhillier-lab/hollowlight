// FROZEN price table of the released tree content version 6 (the 36 ids the Companions v2 C8 step retires; generated from tree version 6 on
// 2026-12-13 by docs/c8-partials/gen-prices.mjs). Used ONLY by the tree-v7 'retireSummons' migration. Never edit, never read live data.
// g/s/gl = gold/shards/Dawnglass per rank at rank 1, m = max rank, c = rank cost multiplier, grp = rising-price group (absent = flat price).
// Every rising-price group named here holds ONLY retired ids (checked at generation), so the steps bound needs no other id.
export const PRICES_V6 = Object.freeze({
  gt_ghost_wolves: { g: 150, s: 0, m: 1, c: 1 },
  gt_phantom_stampede: { g: 100, s: 0, m: 1, c: 1 },
  gt_dire_alpha: { g: 300, s: 0, m: 1, c: 1 },
  su_call: { g: 180, s: 0, m: 1, c: 1, grp: "ghost_wolves" },
  wf_fang: { g: 180, s: 0, m: 1, c: 1, grp: "ghost_wolves" },
  wf_bite: { g: 290, s: 0, m: 1, c: 1, grp: "ghost_wolves" },
  wf_coat: { g: 390, s: 0, m: 1, c: 1, grp: "ghost_wolves" },
  wf_maul: { g: 450, s: 0, m: 1, c: 1, grp: "ghost_wolves" },
  wf_hunt: { g: 570, s: 0, m: 1, c: 1, grp: "ghost_wolves" },
  wf_third: { g: 910, s: 1, m: 1, c: 1 },
  wf_scent: { g: 450, s: 0, m: 1, c: 1, grp: "ghost_wolves" },
  wf_bleed: { g: 390, s: 0, m: 1, c: 1, grp: "ghost_wolves" },
  wf_rend: { g: 570, s: 0, m: 1, c: 1, grp: "ghost_wolves" },
  wf_lope: { g: 290, s: 0, m: 1, c: 1, grp: "ghost_wolves" },
  wf_kindling: { g: 1500, s: 0, m: 1, c: 1, grp: "ghost_wolves" },
  gt_raven_flock: { g: 200, s: 0, m: 1, c: 1 },
  gt_dive_bombers: { g: 200, s: 0, m: 1, c: 1 },
  gt_murder_storm: { g: 400, s: 0, m: 1, c: 1 },
  gt_spearhead: { g: 600, s: 0, m: 1, c: 1 },
  rv_talon: { g: 210, s: 0, m: 1, c: 1, grp: "raven_flock" },
  rv_quill: { g: 320, s: 0, m: 1, c: 1, grp: "raven_flock" },
  rv_wide: { g: 430, s: 0, m: 1, c: 1, grp: "raven_flock" },
  rv_glide: { g: 490, s: 0, m: 1, c: 1, grp: "raven_flock" },
  rv_eye: { g: 630, s: 0, m: 1, c: 1, grp: "raven_flock" },
  rv_watch: { g: 490, s: 0, m: 1, c: 1, grp: "raven_flock" },
  rv_oath: { g: 910, s: 1, m: 1, c: 1 },
  rv_wing: { g: 430, s: 0, m: 1, c: 1, grp: "raven_flock" },
  rv_kin: { g: 390, s: 0, m: 1, c: 1, grp: "raven_flock" },
  rv_beat: { g: 320, s: 0, m: 1, c: 1, grp: "raven_flock" },
  rv_peck: { g: 210, s: 0, m: 1, c: 1, grp: "raven_flock" },
  rv_kindling: { g: 1850, s: 0, m: 1, c: 1, grp: "raven_flock" },
  su_bond: { g: 180, s: 0, m: 1, c: 1, grp: "rings:summoner" },
  su_pot: { g: 390, s: 0, m: 1, c: 1, grp: "rings:summoner" },
  su_swift: { g: 540, s: 0, m: 1, c: 1, grp: "rings:summoner" },
  su_rush: { g: 750, s: 0, m: 1, c: 1, grp: "rings:summoner" },
  su_key: { g: 1800, s: 3, m: 1, c: 1 },
});
export const CREEP_V6 = 0.08;
// FROZEN: every id a tree content version 6 save can hold (live, inert and tombstoned ids of version 6). A tree that owns anything else was
// written by version 7 or later: its stamp was forged down, so the step does NOT refund again.
export const V6_IDS = Object.freeze(new Set(["bo_glyph","bo_hand","bo_ink","bo_kin","bo_kindling","bo_lan1","bo_lan2","bo_lan3","bo_lan4","bo_lan5","bo_lan6","bo_line","bo_page","bo_pierce","bo_quick","bo_ret1","bo_ret2","bo_ret3","bo_ret4","bo_ret5","bo_ret6","bo_seal","bo_swift","bo_tem1","bo_tem2","bo_tem3","bo_tem4","bo_tem5","bo_tem6","bo_twin","bo_ward","bo_way1","bo_way2","bo_way3","br_almanac","br_cardfan","br_hearthkey","br_satchel","br_wardrobe","bs_crawl1","bs_crawl2","bs_crawl3","bs_crow1","bs_crow2","bs_crow3","bs_page","bs_treant1","bs_treant2","bs_treant3","bs_way1","bs_way2","bs_way3","bs_wolf1","bs_wolf2","bs_wolf3","cd_bars","cd_favour","cd_fourth","cd_peek","cd_radar","cd_stir","cd_way1","cd_way2","cd_way3","cd_way4","cd_way5","ch_elias","ch_wren","cl_arc","cl_crack","cl_crown","cl_flash","cl_ground","cl_hum","cl_kin","cl_kindling","cl_power","cl_quick","cl_reach","cl_spark","cl_sta1","cl_sta2","cl_sta3","cl_sta4","cl_sta5","cl_sta6","cl_storm","cl_tet1","cl_tet2","cl_tet3","cl_tet4","cl_tet5","cl_tet6","cl_thu1","cl_thu2","cl_thu3","cl_thu4","cl_thu5","cl_thu6","cl_way1","cl_way2","cl_way3","cl_way4","cl_way5","cl_way6","cl_way7","co_call","co_far","co_glean","co_pull","co_seek1","co_seek2","co_seek3","co_seek4","co_seek5","co_seek6","co_way1","co_way2","co_way3","df_long1","df_long2","df_long3","df_long4","df_star","df_vigil","df_ward","df_way1","df_way2","df_way3","df_way4","df_way5","df_way6","dm_blaze","dm_bra1","dm_bra2","dm_bra3","dm_bra4","dm_bra5","dm_bra6","dm_crash","dm_embers","dm_fireball","dm_glow","dm_impact","dm_kindle","dm_kindle2","dm_kindling","dm_linger","dm_quick","dm_scale","dm_steady","dm_way1","dm_way2","dm_way3","dm_way4","dm_way5","dm_wil1","dm_wil2","dm_wil3","dm_wil4","dm_wil5","dm_wil6","dm_wyr1","dm_wyr2","dm_wyr3","dm_wyr4","dm_wyr5","dm_wyr6","el_lamp","el_wheel","gt_chain_lightning","gt_cinder_brand","gt_cinder_wyrm","gt_cursed_forest_expert","gt_cursed_forest_hard","gt_dire_alpha","gt_dive_bombers","gt_dragonfire_meteor","gt_ghost_wolves","gt_holy_orbit","gt_judgement_wheel","gt_murder_storm","gt_phantom_stampede","gt_raven_flock","gt_returning_pages","gt_soul_lance","gt_spearhead","gt_spirit_bolts","gt_spirit_tempest","gt_static_storm","gt_storm_tether","gt_thunder_judgment","gt_vesper_tide","gt_wildfire","li_coin","li_dawn","li_elder","li_glass","li_heal","li_hearts","li_hoard","li_lantern","li_last","li_magnet","li_oak","li_reach","li_regen","li_root","li_scav","li_step","li_study","li_vigor","li_vow","ma_area","ma_ascend","ma_attune","ma_cast","ma_focus","ma_key","ma_pow3","or_bright","or_ember","or_hal1","or_hal2","or_hal3","or_hal4","or_hal5","or_hal6","or_halo","or_jud1","or_jud2","or_jud3","or_jud4","or_jud5","or_jud6","or_kindle","or_kindling","or_lamp","or_power","or_seventh","or_spin","or_swing","or_tide","or_ves1","or_ves2","or_ves3","or_ves4","or_ves5","or_ves6","or_vigil","or_way1","or_way2","or_way3","or_wick","or_wide","rs_autoset","rs_bless","rs_slot5","rs_start","rs_way1","rs_way2","rs_way3","rv_beat","rv_eye","rv_glide","rv_kin","rv_kindling","rv_oath","rv_peck","rv_quill","rv_talon","rv_watch","rv_way1","rv_way2","rv_way3","rv_way4","rv_way5","rv_wide","rv_wing","sp_auto","sp_ban1","sp_ban2","sp_ban3","sp_cd1","sp_cd2","sp_cd3","sp_cd4","sp_dur","sp_edge","sp_mastery","sp_reroll1","sp_reroll2","sp_reroll3","su_bond","su_call","su_key","su_pot","su_rush","su_swift","tz_crown","tz_marsh","tz_witch","wd_ember","wd_firefly","wd_lilac","wd_motes","wd_petal","wd_rose","wd_way1","wd_way2","wd_way3","wd_way4","wd_way5","wd_white","wf_bite","wf_bleed","wf_coat","wf_fang","wf_hunt","wf_kindling","wf_lope","wf_maul","wf_rend","wf_scent","wf_third","wf_way1","wf_way2","wf_way3","wf_way4","wf_way5","wf_way6","wr_grip","wr_spark"]));
