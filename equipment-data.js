'use strict';
(function(root){
 const items=[
  {
    "id": "01",
    "type": "core",
    "nameJa": "三叉",
    "nameEn": "Fork Core",
    "descriptionJa": "±25°に3発、各0.45D。間隔＋15%。遠方では弾が散る。",
    "descriptionEn": "Fire 3 bolts in a fan, 45% damage each. Attack interval +15%."
  },
  {
    "id": "02",
    "type": "core",
    "nameJa": "穿孔",
    "nameEn": "Drill Core",
    "descriptionJa": "直線1発1.2D、2体追加貫通。貫通のたび威力×0.65。間隔＋25%。",
    "descriptionEn": "Fire a bolt for 120% damage. Pierce 2 extra enemies; each pierce reduces damage to 65%. Attack interval +25%."
  },
  {
    "id": "03",
    "type": "core",
    "nameJa": "跳雷",
    "nameEn": "Spark Core",
    "descriptionJa": "初撃0.8D、別の敵へ2回連鎖、跳ぶたび威力×0.65。単体は弱い。",
    "descriptionEn": "Fire an 80% damage bolt that chains twice to nearby enemies. Each jump deals 65% of the previous hit."
  },
  {
    "id": "04",
    "type": "core",
    "nameJa": "爆裂",
    "nameEn": "Pop Core",
    "descriptionJa": "直撃0.65D＋初回命中時に半径0.3R、0.5Dの爆発（中心対象含む）。未命中時は終端爆発。間隔＋40%。",
    "descriptionEn": "Fire a bolt for 65% damage. Its first hit, or expiry if it misses, creates a 50% damage blast. Radius 30% of range. Attack interval +40%."
  },
  {
    "id": "05",
    "type": "core",
    "nameJa": "周回",
    "nameEn": "Orbit Core",
    "descriptionJa": "2弾各0.6D、半径0.3Rを0.8秒周回。未消費の弾は外へ飛ぶ。間隔＋35%。",
    "descriptionEn": "Create 2 orbiting bolts for 0.8s, 60% damage each. Unspent bolts fly outward. Orbit radius 30% of range. Attack interval +35%."
  },
  {
    "id": "06",
    "type": "core",
    "nameJa": "鏡返し",
    "nameEn": "Mirror Core",
    "descriptionJa": "往路0.7D、復路0.8D。間隔＋40%。往復の軌道で敵に当てる。",
    "descriptionEn": "Fire a bolt for 70% damage that returns for 80% damage. Attack interval +40%."
  },
  {
    "id": "07",
    "type": "technique",
    "nameJa": "分裂のペン先",
    "nameEn": "Shard Quill",
    "descriptionJa": "最初の直接命中で小弾2発（各0.28D、射程0.5R）。1発射1回。直接ダメージ×0.85。",
    "descriptionEn": "The first hit of each cast splits into 2 bolts, 28% damage each, half range. Direct damage −15%."
  },
  {
    "id": "08",
    "type": "technique",
    "nameJa": "貫通の羽根",
    "nameEn": "Piercing Feather",
    "descriptionJa": "各弾の追加貫通＋1。貫通後は威力×0.65。間隔＋15%。",
    "descriptionEn": "All bolts pierce 1 extra enemy. Each pierce deals 65% of the previous hit. Attack interval +15%."
  },
  {
    "id": "09",
    "type": "technique",
    "nameJa": "稲妻の分岐図",
    "nameEn": "Forked Circuit",
    "descriptionJa": "各弾の連鎖＋1（0.45R内、威力×0.65）、最初の発射威力×0.85。",
    "descriptionEn": "All bolts chain 1 extra time within 45% of range. Each jump deals 65% of the previous hit. Starting bolt damage −15%."
  },
  {
    "id": "10",
    "type": "technique",
    "nameJa": "爆発の火花",
    "nameEn": "Bomb Spark",
    "descriptionJa": "最初の直接命中で0.45D、半径0.24Rの爆発。爆裂核では初回爆発＋0.25D、次の別接触で0.45D爆発。直接ダメージ×0.85。",
    "descriptionEn": "First hit creates a 45% damage blast, radius 24% of range. If using Pop Core, add 25% damage to its first blast and blast once more on the next hit. Direct damage −15%."
  },
  {
    "id": "11",
    "type": "technique",
    "nameJa": "追尾の蛍",
    "nameEn": "Homing Firefly",
    "descriptionJa": "外向き直進区間で近い敵へ旋回（最大90°/秒）。弾速×0.8。",
    "descriptionEn": "Bolts steer toward nearby enemies, up to 90°/s. Projectile speed −20%."
  },
  {
    "id": "12",
    "type": "technique",
    "nameJa": "鏡のしおり",
    "nameEn": "Return Bookmark",
    "descriptionJa": "各弾は外向き終了後に最大1回帰還（復路0.55D）。06は復路＋0.25D。往路ダメージ×0.85。",
    "descriptionEn": "Bolts return once for 55% damage. Mirror Core instead gains 25% return damage. Outbound damage −15%."
  },
  {
    "id": "13",
    "type": "technique",
    "nameJa": "遅刻の砂時計",
    "nameEn": "Echo Clock",
    "descriptionJa": "3回目の発射ごと、0.2秒後に0.55Dの弾1発追加（同一castId）。間隔＋12%。",
    "descriptionEn": "Every third cast fires one extra bolt for 55% damage after 0.2s. Attack interval +12%."
  },
  {
    "id": "14",
    "type": "technique",
    "nameJa": "溶けプリンの瓶",
    "nameEn": "Custard Flask",
    "descriptionJa": "最初の直接命中地点に半径0.25R、2秒の床。0.5秒ごと0.12D、同一敵へ重複なし。直接ダメージ×0.8。",
    "descriptionEn": "First hit leaves custard for 2s, 12% damage every 0.5s. Radius 25% of range. Direct damage −20%."
  },
  {
    "id": "15",
    "type": "technique",
    "nameJa": "遠謀のルーペ",
    "nameEn": "Longshot Glass",
    "descriptionJa": "発射後の外向き直進距離0.75R超で直接ダメージ×1.35。0.25R未満では×0.75。周回移動距離は加算しない。",
    "descriptionEn": "After travelling over 75% of range, bolts deal +35% direct damage. Under 25% of range: −25%. Orbiting distance doesn't count."
  },
  {
    "id": "16",
    "type": "technique",
    "nameJa": "ふくらむ魔法",
    "nameEn": "Bubble Spell",
    "descriptionJa": "弾の当たり判定半径＋35%。爆発範囲には影響なし。直接ダメージ×0.85。",
    "descriptionEn": "Bolt hit radius +35%. Blast radius unchanged. Direct damage −15%."
  },
  {
    "id": "17",
    "type": "technique",
    "nameJa": "砂糖がけの呪文",
    "nameEn": "Sugar Hex",
    "descriptionJa": "直接命中した敵を25%減速1.5秒、更新のみ。ボス最大10%。直接ダメージ×0.9。",
    "descriptionEn": "Direct hits slow enemies by 25% for 1.5s; slow does not stack. Bosses: 10% max. Direct damage −10%."
  },
  {
    "id": "18",
    "type": "technique",
    "nameJa": "プリン回収の糸",
    "nameEn": "Pudding Thread",
    "descriptionJa": "弾が0.12R内を通る既存プリンを回収、1発射最大2個。直接ダメージ×0.85。",
    "descriptionEn": "Bolts collect up to 2 nearby puddings per cast. Pickup radius 12% of range. Direct damage −15%."
  },
  {
    "id": "19",
    "type": "relic",
    "nameJa": "いたずらのクズ粉",
    "nameEn": "Mischief Crumbs",
    "descriptionJa": "直接弾で8体撃破すると1.2D、半径0.35Rの爆発。1秒間隔。XP−15%。",
    "descriptionEn": "Every 8 direct bolt kills causes a 120% damage blast. Radius 35% of range. 1s cooldown. XP −15%."
  },
  {
    "id": "20",
    "type": "relic",
    "nameJa": "狙い撃ちの印",
    "nameEn": "Duel Mark",
    "descriptionJa": "同じ敵に異なる4発射が直接命中すると0.8D追加ダメージ。1秒間隔、印4秒で消滅。発射間隔＋10%。",
    "descriptionEn": "Hit the same enemy with 4 different casts to deal 80% bonus damage. 1s cooldown. Marks expire after 4s. Attack interval +10%."
  },
  {
    "id": "21",
    "type": "relic",
    "nameJa": "腹ペコのリボン",
    "nameEn": "Hungry Ribbon",
    "descriptionJa": "プリン5個で次の発射の直接ダメージ＋40%（5秒以内、2秒間隔、1チャージ）。移動速度−10%。",
    "descriptionEn": "Collect 5 puddings to boost your next cast's direct damage by 40%. Lasts 5s; 2s cooldown. Move speed −10%."
  },
  {
    "id": "22",
    "type": "relic",
    "nameJa": "背水のガラス",
    "nameEn": "Desperate Glass",
    "descriptionJa": "HP35%未満で発射間隔−25%。最大HP−20%。",
    "descriptionEn": "Below 35% HP, attack interval −25%. Max HP −20%."
  },
  {
    "id": "23",
    "type": "relic",
    "nameJa": "おすわり魔法陣",
    "nameEn": "Still Circle",
    "descriptionJa": "0.8秒静止後に直接ダメージ＋40%。それ以外−20%。",
    "descriptionEn": "Stand still for 0.8s: direct damage +40%. Otherwise −20%."
  },
  {
    "id": "24",
    "type": "relic",
    "nameJa": "逃げ足の靴",
    "nameEn": "Runaway Shoes",
    "descriptionJa": "1秒移動後に直接ダメージ＋25%。それ以外−20%。",
    "descriptionEn": "Keep moving for 1s: direct damage +25%. Otherwise −20%."
  },
  {
    "id": "25",
    "type": "relic",
    "nameJa": "お守りのプリン皿",
    "nameEn": "Pudding Plate",
    "descriptionJa": "12秒ごとに接触ダメージ1回無効（蓄積なし）。通常回収半径−30%。",
    "descriptionEn": "Block one contact hit every 12s. No stacking. Normal pickup radius −30%."
  },
  {
    "id": "26",
    "type": "relic",
    "nameJa": "はじき返す腕輪",
    "nameEn": "Shove Band",
    "descriptionJa": "直接弾最初の命中で0.1R押し戻す、敵ごと0.5秒間隔、ボス無効。直接ダメージ−20%。",
    "descriptionEn": "First direct hit pushes enemies back by 10% of range. 0.5s cooldown per enemy; bosses immune. Direct damage −20%."
  },
  {
    "id": "27",
    "type": "relic",
    "nameJa": "怒りの小皿",
    "nameEn": "Angry Saucer",
    "descriptionJa": "実被ダメージ時に自分中心1.2D、半径0.35Rの爆発。4秒間隔。最大HP−15%。",
    "descriptionEn": "Taking HP damage releases a 120% damage blast around you. Radius 35% of range. 4s cooldown. Max HP −15%."
  },
  {
    "id": "28",
    "type": "relic",
    "nameJa": "満腹のお約束",
    "nameEn": "Full Feast",
    "descriptionJa": "HP100%時の発射間隔−20%。最大HP−20%。",
    "descriptionEn": "At full HP, attack interval −20%. Max HP −20%."
  },
  {
    "id": "29",
    "type": "relic",
    "nameJa": "どでかいプリン型",
    "nameEn": "Jumbo Mold",
    "descriptionJa": "所持している爆発・床の半径＋30%。範囲効果を一切持たない場合は4発射に1回、最初の弾の終端で0.55D・半径0.25Rの爆発。全ダメージ−15%。",
    "descriptionEn": "Blast and ground-effect radius +30%. If no such effect is equipped, every fourth cast creates a 55% damage blast at its first bolt's end, radius 25% of range. All damage −15%."
  },
  {
    "id": "30",
    "type": "relic",
    "nameJa": "つまみ食いのスプーン",
    "nameEn": "Snack Spoon",
    "descriptionJa": "プリン6個で最大HPの4%回復、3秒間隔。XP−15%。",
    "descriptionEn": "Collect 6 puddings to heal 4% of max HP. 3s cooldown. XP −15%."
  }
];
 const api={items};if(typeof module!=='undefined')module.exports=api;else root.SurvivorEquipmentData=api;
})(globalThis);
