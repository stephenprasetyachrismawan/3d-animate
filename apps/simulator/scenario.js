const jobs = {farmer:'farm',miner:'mine',lumberjack:'wood',fisherman:'fish',builder:'build house',chef:'serve',merchant:'sell'}
const supply = {farm:'food',mine:'stone',wood:'wood',fish:'food'}
const inventory = ['wood','stone','food']
const colors = {blue:0x467dde,red:0xd74952,green:0x199362,purple:0x7846bc,yellow:0xfab323}
const aliases = new Map(Object.entries({
  '!hello':'!wave','sapa':'!wave','makan':'!eat','minum':'!drink','memancing':'!fish',
  'bertani':'!farm','menambang':'!mine','lari':'!run','hujan':'!rain','malam':'!night',
  'luna kayaknya lapar, kasih dia apel':'!feed luna','beri luna apel':'!feed luna',
  'ikuti jejak':'!tracks','buat obor':'!torch','cari kunci':'!key','buka peti':'!open',
  'ikut petualangan':'!adventure','aku ikut juga':'!adventure','cari makanan':'!farm','bikin obor':'!torch','bikin jebakan':'!trap',
}))
const endings = {
  friend:{ending:'dragon_befriended',dragon_status:'companion',dragon_relationship:95,village_reputation:80,forest_safety:true,evidence:'friendship_confirmed'},
  relocate:{ending:'dragon_relocated',dragon_status:'mountain',dragon_relationship:60,village_reputation:85,forest_safety:true,evidence:'relocation_confirmed'},
  escape:{ending:'dragon_escaped',dragon_status:'unknown',dragon_relationship:20,village_reputation:50,forest_safety:false,evidence:'escape_confirmed'},
}
const endingStatus = {dragon_befriended:'companion',dragon_relocated:'mountain',dragon_escaped:'unknown'}
const outcomeKeys = ['id','episode','version','timeline','status','goals','ending','exports','contributors','evidence']
const exportKeys = ['dragon_status','dragon_relationship','village_reputation','forest_safety']
export function validateOutcome(result,seen=new Set()) {
  const fail=reason=>({ok:false,reason})
  if (!result || typeof result!=='object') return fail('Outcome tidak valid')
  if (Object.keys(result).some(k=>!outcomeKeys.includes(k))) return fail('Field tidak terdaftar')
  if (typeof result.id!=='string' || !result.id || seen.has(result.id)) return fail('ID duplikat atau kosong')
  if (result.episode!=='aetheria.lost_kingdom.s01.e03' || result.version!=='1.0.0' || result.timeline!=='aetheria.main') return fail('Kontrak episode tidak cocok')
  if (result.status!=='completed' || !result.goals?.discover_dragon || !result.goals?.resolve_food_mystery) return fail('Semua tujuan wajib selesai')
  if (!Object.hasOwn(endingStatus,result.ending)) return fail('Ending tidak diizinkan')
  const ex=result.exports
  if (!ex || typeof ex!=='object' || Object.keys(ex).some(k=>!exportKeys.includes(k))) return fail('Field ekspor tidak terdaftar')
  if (ex.dragon_status!==endingStatus[result.ending]) return fail('Status ekspor tidak cocok dengan ending')
  if (!Number.isInteger(ex.dragon_relationship) || ex.dragon_relationship<0 || ex.dragon_relationship>100 ||
      !Number.isInteger(ex.village_reputation) || ex.village_reputation<0 || ex.village_reputation>100 ||
      typeof ex.forest_safety!=='boolean') return fail('Tipe atau rentang ekspor tidak sah')
  if (!Array.isArray(result.contributors) || !Array.isArray(result.evidence) || !result.evidence.length) return fail('Bukti atau kontributor kosong')
  seen.add(result.id)
  return {ok:true}
}
export function scenario(seed) {
  let players,commit,reject
  const village = {wood:0,stone:0,food:10,houses:0,served:0,order:null,defense:0}
  const effects = {rain:false,night:false,light:true,fireworks:-10000,cat:false,luna:'idle',at:-10000}
  const offers = new Map(), transfers = new Map(), locks = new Map()
  const quest = {episode:3,party:[],wood:2,rope:1,torch:false,tracks:false,key:null,opened:false,ending:null,route:null,evidence:[]}
  let decisions=0, nextDecision=5000
  const rainVotes=new Set()
  let poll = null
  const ballots = new Map()
  function join(p,key) {
    let hash = seed
    for (const letter of key) hash = Math.imul(hash ^ letter.charCodeAt(0),16777619)>>>0
    Object.assign(p,{seed:hash,generator:1,xp:0,coins:0,energy:100,job:'farmer',color:hash%7,
      hair:hash%30,team:null,pet:null,gear:null,outfit:null,wood:0,stone:0,food:0,flowers:1})
  }
  function release(id) {
    const tx=transfers.get(id)
    transfers.delete(id)
    locks.delete(tx.from)
    locks.delete(tx.to)
  }
  function leave(key) {
    for (const [to,offer] of offers) if (to===key || offer.from===key) offers.delete(to)
    const id=locks.get(key)
    if (id) {
      release(id)
      commit('Serah terima dibatalkan karena pemain keluar',key)
    }
    rainVotes.delete(key)
    if (poll?.open) ballots.delete(key)
  }
  function advance(now) {
    // Process deadlines chronologically even when replay skips intermediate frames.
    const due=new Set()
    for (const tx of transfers.values()) if (tx.due<=now) due.add(tx.due)
    for (const offer of offers.values()) if (offer.until<=now) due.add(offer.until)
    if (poll?.open && poll.end<=now) due.add(poll.end)
    if (village.order && village.order.until<=now) due.add(village.order.until)
    for (const t of [...due].sort((a,b)=>a-b)) settle(t)
    if (now>=nextDecision) settle(now)
  }
  function settle(now) {
    for (const [id,tx] of transfers) {
      if (now<tx.due) continue
      const a=players.get(tx.from), b=players.get(tx.to)
      release(id)
      if (!a.active || !b.active || !a.apples || b.apples>=99) {
        commit('Serah terima gagal',tx.from)
        continue
      }
      a.apples--
      b.apples++
      a.action=b.action='wave'
      a.at=b.at=tx.due
      commit(a.name+' memberi satu apel kepada '+b.name,tx.from)
    }
    if (now>=nextDecision) {
      const cycle=Math.floor(now/5000)
      nextDecision=(cycle+1)*5000
      for (const [key,p] of players) {
        if (!p.active || p.action==='sleep' || locks.has(key)) continue
        if (cycle*5000-Math.max(p.at,p.lastSeen??0)>=60000 && !/^tamu\d+$/.test(key)) {
          p.action='sleep'
          decisions++
        } else if (cycle*5000-p.at>=5000 && /^tamu\d+$/.test(key)) {
          p.action=['wave','walk','idle','dance'][(p.seed+cycle)%4]
          decisions+=cycle-Math.ceil(p.at/5000)
          p.at=cycle*5000
        }
      }
    }
    for (const [to,offer] of offers) if (offer.until<=now) {
      offers.delete(to)
      commit('Undangan kedaluwarsa',to)
    }
    if (poll?.open && now>=poll.end) {
      const tally = poll.options.map((_,i)=>[...ballots.values()].filter(v=>v===i).length)
      const best=Math.max(...tally)
      const winner=tally.filter(n=>n===best).length===1 ? tally.indexOf(best) : 1
      poll={...poll,open:false,tally,result:poll.options[winner]}
      commit('Hasil kotak misterius · '+poll.result)
      if (winner===0) village.food+=5
    }
    if (village.order && now>=village.order.until) {
      village.order=null
      commit('Pesanan melewati batas waktu')
    }
  }
  function command(p,key,raw,now,id) {
    if (locks.has(key)) return reject('Tangan masih dipakai')
    let cmd=aliases.get(raw) ?? raw
    if (p.action!=='sleep') p.lastSeen=now
    const say=text=>commit(p.name+' '+text,key)
    function act(action,text) {
      p.action=action
      p.at=now
      return say(text)
    }
    if (cmd==='!inventory') return say('· apel '+p.apples+' · kayu '+p.wood+' · batu '+p.stone+' · makanan '+p.food+' · koin '+p.coins)
    if (cmd==='!wake' || cmd==='bangun') { p.energy=100; return act('idle','bangun') }
    if (p.action==='sleep') return reject('Bangunkan dengan !wake')
    if (cmd==='!work') cmd='!'+jobs[p.job]
    if (cmd==='!run') return act('run','berlari')
    if (cmd==='!eat' || cmd==='!drink') {
      if (cmd==='!eat') {
        if (!p.apples && !p.food) return reject('Tidak ada makanan')
        if (p.food) p.food--
        else p.apples--
      }
      p.energy=Math.min(100,p.energy+20)
      return act('wave',cmd==='!eat'?'makan':'minum')
    }
    const task=cmd.slice(1)
    if (cmd.startsWith('!') && Object.hasOwn(supply,task)) {
      if (p.energy<5) return reject('Energi kurang. Makan atau minum dahulu.')
      p.energy-=5
      p.xp+=5
      p[supply[task]]+=10
      p.zone=task==='fish'?2:task==='mine'?1:0
      return act('walk','bekerja · +10 '+supply[task])
    }
    if (cmd==='!sell') {
      if (!p.food) return reject('Butuh satu makanan')
      p.food--; p.coins+=2
      return say('menjual satu makanan')
    }
    if (cmd==='!donate') {
      if (!inventory.some(k=>p[k])) return reject('Inventaris kosong')
      for (const k of inventory) {village[k]+=p[k];p[k]=0}
      return say('menyumbangkan bahan ke desa')
    }
    if (cmd==='!build house') {
      const missing=inventory.filter(k=>village[k]<100).map(k=>k+' '+(100-village[k]))
      if (missing.length) return reject('Kekurangan '+missing.join(', '))
      for (const k of inventory) village[k]-=100
      village.houses++; p.xp+=50
      return act('jump','membangun rumah')
    }
    if (cmd==='!order') {
      if (village.order) return reject('Masih ada pesanan')
      village.order={until:now+30000}
      return say('membuka pesanan 5 makanan selama 30 detik')
    }
    if (cmd==='!serve') {
      if (!village.order || village.food<5) return reject('Perlu pesanan dan 5 makanan desa')
      village.food-=5; village.order=null; village.served++; p.coins+=5
      return say('menyajikan pesanan')
    }
    if (cmd==='!defend village') { village.defense++; return act('jump','menjaga desa') }
    const style=/^!(job|wear|hair|color|equip|pet|jointeam) ([a-z0-9]+)$/.exec(cmd)
    if (style) {
      const [,part,value]=style
      if (part==='job' && Object.hasOwn(jobs,value)) p.job=value
      else if (part==='color' && Object.hasOwn(colors,value)) p.shirt=colors[value]
      else if (part==='hair' && /^([0-9]|[12][0-9])$/.test(value)) p.hair=Number(value)
      else if (part==='wear' && Object.hasOwn(jobs,value)) p.outfit=value
      else if (part==='equip' && value==='sword') p.gear=value
      else if (part==='pet' && value==='cat') p.pet=value
      else if (part==='jointeam' && ['red','blue'].includes(value)) {
        if ([...players.values()].filter(a=>a.team===value).length>=20) return reject('Tim penuh')
        p.team=value
      } else return reject('Pilihan tidak tersedia')
      return say('· '+part+' '+value)
    }
    if (cmd==='!party') return say('· tim '+(p.team??'belum dipilih'))
    if (cmd==='!start race') {
      const racers=[...players.values()].filter(a=>a.active && a.team && a.team===p.team && a.action!=='sleep' && !locks.has(a.name.toLowerCase()))
      if (racers.length<2) return reject('Minimal dua anggota tim aktif')
      for (const a of racers) {a.action='run';a.at=now}
      return say('memulai lomba untuk '+racers.length+' anggota')
    }
    if (cmd==='!feed luna' || cmd==='!give @luna apple' || cmd==='!gift luna flower') {
      const stock=cmd.endsWith('flower')?'flowers':'apples'
      if (p[stock]<1) return reject('Stok habis')
      p[stock]--
      effects.luna='wave'; effects.at=now
      return say('memberi Luna '+(stock==='flowers'?'bunga':'apel'))
    }
    const target=/^!(wave|give|help|follow|trade|invite|race|duet) @([a-z][a-z0-9_]{0,19})( apple)?$/.exec(cmd)
    if (target) {
      const [,kind,to,item]=target
      if ((kind==='give')!==Boolean(item)) return reject('Gunakan !give @nama apple')
      const b=players.get(to)
      if (!b?.active || b===p || b.action==='sleep' || locks.has(to)) return reject('Target tidak tersedia')
      if (kind==='give') {
        if (!p.apples || b.apples>=99) return reject('Stok atau kapasitas tidak cukup')
        transfers.set(id,{from:key,to,due:now+1500})
        locks.set(key,id); locks.set(to,id)
        p.zone=b.zone
        return act('walk','mendekati '+b.name)
      }
      if (kind==='wave') return act('wave','menyapa '+b.name)
      if (kind==='follow') {p.zone=b.zone;return act('walk','mengikuti '+b.name)}
      if (kind==='help') {b.energy=Math.min(100,b.energy+5);return act('wave','membantu '+b.name)}
      if (offers.has(to)) return reject('Target masih punya undangan')
      offers.set(to,{from:key,kind,until:now+15000})
      return say('mengundang '+b.name+' · '+kind+' · balas !accept atau !decline')
    }
    if (cmd==='!accept' || cmd==='!decline') {
      const offer=offers.get(key)
      if (!offer) return reject('Tidak ada undangan')
      const a=players.get(offer.from)
      if (!a.active || a.action==='sleep' || locks.has(offer.from)) return reject('Pengirim tidak tersedia')
      offers.delete(key)
      if (cmd==='!decline') return say('menolak undangan')
      if (offer.kind==='trade') {
        if (!a.apples || !p.food || p.apples>=99) return reject('Perlu satu apel pengirim dan satu makanan penerima')
        a.apples--;p.apples++;p.food--;a.food++
      }
      if (offer.kind==='invite') p.zone=a.zone
      a.at=now
      a.action=offer.kind==='race'?'run':offer.kind==='duet'?'dance':'wave'
      return act(a.action,'menerima '+offer.kind+' dari '+a.name)
    }
    if (cmd==='!poll') {
      if (poll?.open) return reject('Voting masih aktif')
      ballots.clear()
      poll={open:true,end:now+15000,options:['Buka','Abaikan','Hancurkan']}
      return say('membuka voting kotak selama 15 detik')
    }
    if (cmd.startsWith('!box ')) {
      if (!poll?.open || !/^!box [123]$/.test(cmd)) return reject('Voting tidak tersedia')
      ballots.set(key,Number(cmd.at(-1))-1)
      return say('memilih pada voting kotak')
    }
    if (['!rain','!night','!light','!fireworks','!spawn cat','!vote rain'].includes(cmd)) {
      if (cmd==='!vote rain') {
        rainVotes.add(key)
        if (rainVotes.size<3) return say('mendukung hujan · '+rainVotes.size+'/3')
        effects.rain=true
        rainVotes.clear()
        return say('memenuhi dukungan untuk hujan')
      }
      if (cmd==='!fireworks') effects.fireworks=now
      else if (cmd==='!spawn cat') effects.cat=true
      else effects[task]=!effects[task]
      return say('· '+task)
    }
    if (cmd==='!trap') {
      if (quest.trap) return reject('Jebakan sudah terpasang')
      const missing=[quest.wood<5 && (5-quest.wood)+' kayu',quest.rope<1 && '1 tali'].filter(Boolean)
      if (missing.length) return reject('Kurang '+missing.join(' dan ')+' untuk jebakan')
      quest.wood-=5
      quest.rope-=1
      quest.trap=true
      quest.tracks=true
      quest.evidence.push('trap_set')
      return say('memasang jebakan dan menemukan jejak')
    }
    if (cmd==='!supply') {
      if (p.wood<1) return reject('Kumpulkan kayu dengan !wood')
      quest.wood+=p.wood
      p.wood=0
      return say('menyumbangkan kayu untuk petualangan')
    }
    if (cmd==='!adventure') {
      if (quest.party.includes(key) || quest.party.length>=3) return reject('Sudah ikut atau kelompok penuh')
      quest.party.push(key)
      return say('ikut petualangan')
    }
    if (cmd==='!torch' || cmd==='guys, kita craft torch dulu' || cmd==='jangan masuk gua dulu, bikin obor aja') {
      if (quest.torch || !quest.wood || !quest.rope) return reject('Obor sudah ada atau bahan kurang')
      quest.wood--;quest.rope--;quest.torch=true
      quest.evidence.push('torch_ready')
      return say('membuat obor')
    }
    if (cmd==='!cross') {
      if (!quest.ending || quest.crossed) return reject('Belum ada rute aktif')
      if (!quest.party.includes(key)) return reject('Hanya peserta petualangan')
      if (quest.ending==='relocate') {
        if (p.job!=='builder' || quest.wood<5) return reject('Jembatan perlu pembangun dan 5 kayu')
        quest.wood-=5
      }
      if (quest.ending==='escape' && !quest.alternate) return reject('Jelajahi jalur dahulu')
      quest.crossed=true
      return act('jump','berhasil menyeberang · '+quest.route)
    }
    if (cmd==='!explore' && quest.ending==='escape') {
      if (!quest.party.includes(key)) return reject('Hanya peserta petualangan')
      quest.alternate=true
      return act('walk','menemukan jalur alternatif')
    }
    if (cmd==='!tracks' || cmd==='!explore' || cmd==='!explore cave') {
      if (!quest.torch || !quest.party.includes(key)) return reject('Butuh obor dan anggota petualangan')
      quest.tracks=true
      if (!quest.evidence.includes('tracks_found')) quest.evidence.push('tracks_found')
      return act('walk','menemukan jejak menuju gua')
    }
    if (cmd==='!key') {
      if (!quest.tracks || quest.key) return reject('Belum ada jejak atau kunci sudah ditemukan')
      quest.key=key
      quest.evidence.push('key_found')
      return say('menemukan kunci')
    }
    if (cmd==='!open') {
      if (quest.key!==key || quest.opened) return reject('Peti sudah dibuka atau kunci bukan milikmu')
      quest.opened=true
      quest.evidence.push('dragon_seen','food_resolved')
      return say('membuka peti dan menemukan bukti tentang naga')
    }
    if (['!friend','!relocate','!escape'].includes(cmd)) {
      if (!quest.opened || quest.ending || !quest.party.includes(key)) return reject('Bukti atau izin tidak cukup')
      quest.ending=task
      quest.contributors=[...new Set([...quest.party,quest.key])]
      quest.evidence.push(endings[task].evidence)
      quest.route={friend:'Terbang bersama naga',relocate:'Bangun jembatan',escape:'Cari jalur alternatif'}[task]
      quest.episode=4
      return say('menyelesaikan misteri · '+quest.route)
    }
    if (cmd==='aku juga mau ikut dia') return reject('Mau ikut Luna atau Budi?')
    if (!quest.opened && /\bnaga\b/.test(cmd)) return say('· dugaan menarik, bukti apa yang mendukungnya?')
    if (/^(kenapa|mengapa|apakah) /.test(cmd) && cmd.includes('peti')) return say(quest.opened?'· peti sudah dibuka':'· peti masih terkunci')
    if (cmd.startsWith('jangan ')) return reject('Keberatan diterima tanpa menjalankan aksi')
    if (cmd==='!wave') return act('wave','menyapa')
  }
  return {
    connect(a,b,c) {players=a;commit=b;reject=c},
    join,leave,command,advance,
    profile(name) {return structuredClone(players.get(name.toLowerCase()))},
    status() {
      const facts=[]
      if (quest.torch) facts.push('obor siap')
      if (quest.trap) facts.push('jebakan terpasang')
      if (quest.tracks) facts.push('jejak ditemukan')
      if (quest.key) facts.push('kunci ditemukan oleh '+quest.key)
      if (quest.opened) facts.push('peti terbuka')
      if (quest.route) facts.push('rute · '+quest.route)
      const recap={
        spoilerFree:!quest.opened,
        facts:facts.length?facts:['makanan gudang berkurang'],
        question:quest.ending?(quest.crossed?'Rute selesai':'Bagaimana menyeberang?'):quest.opened?'Pilih rute penyelesaian':quest.key?'Buka peti dengan kunci':quest.tracks?'Cari kunci di sekitar gua':'Apa yang diperiksa dulu?',
        contributors:[...new Set([...quest.party,...(quest.key?[quest.key]:[])])],
      }
      let outcome=null
      if (quest.ending) {
        const meta=endings[quest.ending]
        outcome={
          id:`s${seed}.e03.finish`,
          episode:'aetheria.lost_kingdom.s01.e03',
          version:'1.0.0',
          timeline:'aetheria.main',
          status:'completed',
          goals:{discover_dragon:quest.opened,resolve_food_mystery:Boolean(quest.ending)},
          ending:meta.ending,
          exports:{dragon_status:meta.dragon_status,dragon_relationship:meta.dragon_relationship,village_reputation:meta.village_reputation,forest_safety:meta.forest_safety},
          contributors:quest.contributors??recap.contributors,
          evidence:quest.evidence.map(e=>`s${seed}.${e}`),
        }
      }
      return structuredClone({decisions,village,effects,quest,poll,ballots:ballots.size,offers:offers.size,transfers:[...transfers.values()],recap,outcome})
    },
  }
}
