// SECOND SPRING - local demo (no server). Open with VS Code "Live Server".
const $=s=>document.querySelector(s),NS='http://www.w3.org/2000/svg';
/* TABLET: true on touch devices whose main input is a finger (tablets). Add ?tablet to the address to try it on a computer.
   It puts the class "tablet" on <html>; every tablet-only style in style.css starts with html.tablet, so computers never use them */
const TABLET=matchMedia('(hover: none) and (pointer: coarse)').matches||/[?&]tablet\b/.test(location.search);
if(TABLET)document.documentElement.classList.add('tablet');
/* AUTO SCALE (computers only): the HUD grows and shrinks with the window. UIS = 1 on a full-screen 1920×1080 window, so that size looks
   exactly as before; a smaller window shrinks it (down to 0.7), a bigger one grows it (up to 1.5). Tablets keep their own sizes (UIS stays 1).
   style.css reads the number as var(--ui). */
const UI_REF_W=1920,UI_REF_H=900;let UIS=1;
function uiScale(){UIS=TABLET?1:Math.max(.7,Math.min(1.5,innerWidth/UI_REF_W,innerHeight/UI_REF_H));document.documentElement.style.setProperty('--ui',UIS)}
uiScale();
let UIRAF=0;addEventListener('resize',()=>{cancelAnimationFrame(UIRAF);UIRAF=requestAnimationFrame(()=>{uiScale();renderUI()})}); // a new window size redraws the HUD at the new scale
const SORTHINT=TABLET?'tap Sort to change':'right click to change'; // tablets have no right click, so they get a Sort button
const R={cr:'Credits',sa:'Salvage',re:'Rare mineral',se:'Seeds',fc:'Fusion Cells',bc:'Biochar'};
const LN={f:'Forest',w:'Wetland',s:'Settlement',p:'Fusion Plant',c:'Wildlife Corridor',r:'Clear a Ruin',x:'Ruin',u:'Remove your Forest',z:'Fusion Suburb Settlement'};
const PC=['#4be07a','#ef5a52','#f0c63c','#4f8cff'];
const SYMS=['<polygon points="0,-7.3 7.3,0 0,7.3 -7.3,0" fill="#39d56b"/>','<polygon points="0,-7 7.5,6 -7.5,6" fill="#f34f52"/>','<circle r="7.2" fill="#f5d343"/>','<rect x="-6.8" y="-6.8" width="13.6" height="13.6" rx="1.4" fill="#4299ff"/>'];
const symG=i=>`<g stroke="#101a14" stroke-width="1.5" stroke-linejoin="round">${SYMS[i]}</g>`,symHTML=(i,px)=>`<svg viewBox="-9 -9 18 18" width="${px}" height="${px}">${symG(i)}</svg>`;
/* CORPORATIONS: one per line. n name, t tagline, h colour hue, cr starting Credits, st starting resources, pr starting production, d effect text.
   The ability is data too:  ab: card effect codes that work like an Active card the corporation always has (K{science:2} discount, W{...} trigger, VS{c:1} game-end points;
   K{E:2} / K{A:1} = Event / Active cards cost less, W{track.so:...} = when YOU raise Soil, W{place.r:...} = when you clear a Ruin).
   Special rules: cards = extra starting cards, see = cards seen each generation (normally 5), pv = what 1 resource pays toward its synergy (pv:{sa:3}), fcbc = Biochar made from each Fusion Cell */
const CORPS=[
{n:'Nomad Caravan Union',t:'Travelling traders',h:55,cr:40,ab:['K{E:2}'],d:'Event cards cost 2 less'},
{n:'Tinker Collective',t:'Workshop co-op',h:15,cr:42,pr:{cr:1},ab:['K{A:1}'],d:'Active cards cost 1 less'},
{n:'Northstar Cartographers',t:'Survey mappers',h:240,cr:44,see:6,d:'Each generation you see 6 cards and keep 3'},
{n:'Rubblewright Salvors',t:'Ruin breakers',h:345,cr:45,st:{sa:2},ab:['W{place.r:Gsa4,Gcr3}'],d:'Clearing a Ruin also gives +4 Salvage and +3 Cr'},
{n:'Cinderbloom Kilns',t:'Fusion kiln burners',h:305,cr:34,pr:{fc:1},fcbc:2,d:'Each Fusion Cell turns into 2 Biochar'},
{n:'Hollowfen Rangers',t:'Wildlife wardens',h:150,cr:44,ab:['K{wildlife:3}','VS{c:1}'],d:'Wildlife cards cost 3 less. Your Wildlife Corridors score +1 VP each'},
{n:'Cairn Heavy Industries',t:'Heavy industry',h:35,cr:36,st:{sa:2},ab:['W{place.s:Psa1}'],d:'Settlements you place give +1 Salvage prod'},
{n:'Lumen Institute',t:'Field scientists',h:270,cr:42,cards:2,ab:['K{science:2}'],d:'Science cards cost 2 less'},
{n:'Ironvale Foundries',t:'Steel guild',h:210,cr:30,pr:{sa:1},pv:{sa:3},d:'Salvage pays 3 Cr each for Industry cards'},
{n:'Kessel Engineworks',t:'Machine rebuilders',h:115,cr:44,st:{re:1},ab:['W{play.engine:Gre1}'],d:'When you play an Engine card, gain 1 Rare mineral'},
{n:'Loamwright Farms',t:'Soil farmers',h:80,cr:41,pr:{bc:1},ab:['W{track.so:Gse2}'],d:'Each time you raise Soil, gain 2 Seeds'},
{n:'Brightwater Grid',t:'Power utility',h:185,cr:40,pr:{fc:1},ab:['W{play.power:Gfc3}'],d:'When you play a Power card, gain 3 Fusion Cells'}];
const corpFx=p=>(p.c&&p.c.ab)||[]; // the corporation's ability codes
/* CARD SYNERGIES - shown as symbols in the card's top right corner. They are the only card categories. To add a new one: add a line here and put its icon in ui/syn/<key>.svg.
   pay:'sa' / v:2 means 1 of that resource pays 2 Credits toward cards with this synergy. */
const SYN={
 industry:  {n:'Industry',pay:'sa',v:2},
 engine:    {n:'Engine',pay:'re',v:3},
 science:   {n:'Science'},
 recycling: {n:'Recycling'},
 power:     {n:'Power'},
 fusioncell:{n:'Fusion Cell'},
 soil:      {n:'Soil'},
 air:       {n:'Clean Air'},
 wildlife:  {n:'Wildlife'},
 settlement:{n:'Settlement'}};
/* CARDS: one card per line:  name | cost | type | synergies | requirement | effects | flavour text
   type: B Build (stays in play), A Active (stays in play: an action, a trigger or a discount), E Event (played once)
   synergies: 0-3 keys from SYN above, separated by spaces
   requirement (optional): co>=8, co<=10 (CO2 track), so>=4, so<=7 (Soil %), we>=2 (Wetlands), syn.science>=3 (Science cards you have played), own.p (you own a Fusion Plant), own.p2 (you own 2), own.f (you own a Forest)
   effects, separated by spaces:
     Pse2 production (+2 Seeds every generation)   Gcr3 gain now (Gcr1/t = 1 Credit per tile you own)   Tco Tso Twe track step
     Lf Lw Ls Lp Lc place a Forest / Wetland / Settlement / Fusion Plant / Wildlife Corridor   Lr clear a ruin   Lx place a Ruin on an empty hex (no owner)   D2 draw cards   V2 victory points (V-1 = minus one)
     Qcr5 steal up to 5 from a rival   Xse4 a rival loses up to 4   Zfc1 a rival loses 1 production
     A{sa2:Gcr5} action once per generation (pay left, get right; tok1 = add a token to this card)
     W{play.industry:Gcr2} trigger. play.<synergy> or play.E (you play one), place.f (you place one), any.p (anyone places one), anytrack.co / anytrack.so (anyone lowers CO2 / raises Soil)
     K{industry:2} your cards with that synergy cost less (K{all:1} = every card)
     VS{syn.science:2} game end: 1 VP per 2 Science cards played (VS{f:3}: per 3 Forests you own)   VT2 game end: 1 VP per 2 tokens on this card
     VS2{p:1} = 2 VP per Fusion Plant (a number after VS multiplies)   VC game end: 1 VP per full track (a full Wetlands track counts 2)
     Lz place a Settlement that also scores 2 VP per touching Fusion Plant   Uf remove one of your Forests
     Hfc your Fusion Cells don't turn into Biochar   Mfc3 gain 3x the Fusion Cells you have now   Bfc every rival loses all Fusion Cells, you gain half
     Iw4fc each generation +1 Fusion Cell per Wetland on the board (max 4)   Sw take the next card from the deck that places a Wetland
     Y2bc3 discard up to 2 cards from your hand, 3 Biochar each   Fscience.cr2 draw 1: keep it if it is Science, otherwise discard it and gain 2 Cr
     W{rival.science:D1} trigger when a RIVAL plays a Science card
     C2 to play this card, also discard 2 other cards from your hand (C2:science = 2 other cards, OR just 1 Science card)
     A{dc1:Gcr3} an action whose cost is discarding 1 card from your hand   W{discard:Gse2} trigger: each card YOU discard from your hand
     J1 steal 1 random card from a chosen rival's hand   N1 a chosen rival discards 1 random card from their hand */
const CARDS=`Ruin Clearance Crew|6|E|recycling||Lr Gsa3|Somebody has to move the rubble.
Seed Vault Opening|10|E|soil||Gse5 Tso|Frozen for decades, hungry for sunlight.
Tidal Fusion Reactor|14|B|power fusioncell||Pfc1 Iw4fc|The moon does the heavy lifting.
Mycorrhizal Network|12|B|soil||Pse2|The forest has had wi-fi all along.
Carbon Capture Towers|20|A|engine air||A{fc6:Tco}|Skyscrapers that inhale for a living.
Scrapyard Foundry|12|B|industry recycling||Psa2|One era's junk is the next one's steel.
Rare Earth Reclaimers|18|B|engine recycling||Pre2|Old gadgets, new metals, no mining.
Floodplain Restoration|15|B|wildlife soil||Lw Pbc1|Let the river remember where it lived.
Pollinator Swarm|8|E|wildlife||Gse4 D1|Tiny wings, enormous plans.
Biochar Kilns|8|B|industry soil||Pbc2 Pfc-1|Burn slow, bury carbon, grow better.
Nuclear Winter Reversal|24|E|science air||Tco Tco|The long thaw begins today.
Greenbelt Charter|25|B|settlement||Ls Pcr2 V1|A promise written in grass.
Prairie Rewilding Programme|13|B|wildlife air||Lf Pse1|The bison are on their way back.
Salvage Auctions|5|E|recycling||Gcr6 Gsa2|Going once, going twice, sold for scrap.
Aquifer Recharge|17|B|science||Lw Pcr1|Patience, drop by drop.
Solar Farm Grid|11|B|power||Pfc2|Free power, if you can stand the glare.
Enclave Exchange|7|A|industry||A{sa1:Gcr3}|One survivor's junk is another's currency.
Soil Microbiome Lab|16|A|science soil||A{bc6:Tso}|A billion tiny employees, zero salaries.
Rewilding Drone Fleet|12|A|engine wildlife||A{cr3:Gse2}|Seeds from above, no questions asked.
Old World Archive Dig|6|E|recycling science||D2 Gre1|Turns out they did keep receipts.
Wildlife Corridor Pact|15|B|wildlife||Lc Gcr2|Fences down, paws welcome.
Fusion Plant Prototype|13|B|power engine||Lp Pre1|It works. Mostly.
Peatland Revival|20|B|soil air wildlife||Lw Pbc1 V2|The bog is back, and it brought friends.
Sealed Enclave Charter|20|B|settlement||Ls Pcr2|Closed doors, open ledgers.
Orchard Terraces|10|B|soil||Pse1 Pcr1 V1|Apples grow where the asphalt cracked.
Terraformer Veterans|7|B|||Pcr1 V1|They have seen worse than this swamp.
Scrap Metal Rush|3|E|recycling||Gsa5|Finders keepers, weighers payers.
Mangrove Barrier|15|B|air||Lw Gse3|Roots against the rising tide.
High Density Housing|27|B|settlement industry||Ls Pcr1 V2|Cozy is a matter of perspective.
Atmospheric Filtration Grid|22|B|engine air||Pcr2 V2|Breathe in. Thank the machine.
Glacier Regrowth Project|28|E|science soil||Tso Tso Lw|Slow ice, slower paperwork.
Fusion Cell Surplus|4|E|fusioncell||Gfc6|Overstocked and slightly warm.
Compost Network|8|A|soil||A{se2:Gbc3}|Nothing is waste if you wait long enough.
Heavy Machinery Depot|12|B|industry engine recycling||Psa1 Pre1|Beeps loudly, moves mountains.
Earth Day Festival|5|E|||Gcr1/t|Every tile a reason to celebrate.
Hydroponic Skyfarm|14|B|engine||Pse3|Lettuce, but make it vertical.
Genetic Archive Reboot|26|B|science soil||Pse2 Tso V2|Restore from backup. Fingers crossed.
Ghost City Rebuild|21|B|recycling settlement||Lr Ls Pcr1|Cozy is a matter of time.
Weather Control Network|28|E|science engine air||Lw Gse5 Gbc4|Rain on request, sun on Sundays.
The Great Greening|35|B|soil air||Tso Lw V4|And then, one morning, everything was green.
Salvage Yard Cranes|8|B|industry||Psa1 Gsa2|Old cranes, new purpose.
Steel Reclamation Mill|15|B|industry||Psa2 V1|Melted down and built back up.
Rolling Mill Restart|13|B|industry||Psa1 Pcr1|It groaned, then it rolled.
Assembly Line Reborn|18|B|industry|syn.industry>=2|Psa1 Pcr2 V1|The conveyor belt remembers.
Workshop Cooperative|6|B|industry||Pcr1 Gsa1|Shared tools, shared profits.
Rivet Foundry|10|B|industry||Psa1 Gsa4|Hot iron, steady hands.
Industrial Commons|26|B|industry|syn.industry>=4|Psa2 Pcr2 V2|A factory owned by everyone.
Machine Shop Annex|7|B|industry||Psa1|One lathe, big ambitions.
Freight Depot Revival|11|B|industry||Pcr2|The trains still know the way.
Tool and Die Works|9|B|industry||Pcr1 D1|Precision, salvaged.
Forge Quarter|22|B|industry|own.p|Psa3 V1|A whole district that smells of hot metal.
Rail Yard Salvage|14|B|industry recycling||Psa1 Gsa4 Pcr1|Ten thousand tonnes of rusty opportunity.
Cement Kiln Restart|12|B|industry|co>=8|Psa2 Gcr2|Dirty, cheap and only possible early on.
Coal Bunker Conversion|5|B|industry||Pfc2 V-1|Not proud of it, but it runs.
Smokestack Refit|16|B|industry air||Psa1 Tco|Same chimney, cleaner breath.
Glassworks Kilns|13|B|industry||Pbc1 Pcr1 Gsa2|Sand in, windows out.
Union Hall|10|B|industry|syn.industry>=3|Pcr2 V1|Solidarity, with coffee.
Mega-Press Plant|33|B|industry engine|own.p|Psa3 Pre1 V1|It presses whole cars flat. Politely.
Charcoal Retort Yard|16|B|industry soil||Pbc3|Wood in, carbon underground.
Scrap-Fed Reactor|12|B|industry fusioncell||Pfc3 Pcr-1|Feeds on yesterday.
Concrete Crushers|9|B|industry recycling||Psa1 Gsa3|Rubble in, gravel out.
Geothermal Wellhead|16|B|power industry||Lp Pfc1|The planet's own boiler room.
Microgrid Substation|12|B|power industry|own.p|Pcr2 Pfc1|Small grid, big reliability.
Grid Restoration Crews|11|B|power industry|own.p|Pcr1 Pfc1 Gsa2|Climbing poles since the collapse.
Turbine Repair Line|19|B|industry engine||Pre2 Pcr1|Every blade balanced by hand.
Magnet Recovery Works|17|B|engine||Pre2|Pulling metals out of motors.
Precision Lathes|22|B|industry engine|own.p|Pre2 V1|Tolerances finer than a hair.
Excavator Fleet|18|B|industry engine|own.p|Psa2 Pre1|Big yellow optimism.
Gearbox Rebuilders|12|B|industry engine||Pre1 Gsa3|Teeth, oil and patience.
Automated Sorting Line|26|B|industry engine recycling|own.p|Pre2 D1|The robots know what goes where.
Exoskeleton Workshop|16|B|industry engine||Pre2 Gcr2|Lift a beam, save a back.
Landfill Mining Rig|15|B|industry engine recycling||Psa1 Pre1 Gsa2|The richest mine is the old dump.
Electric Tractor Pool|15|B|engine soil||Pse2 Pcr1|Quiet fields, loud harvests.
Rewound Motors|11|B|engine||Pcr2|New copper, old hum.
Battery Swap Network|18|B|engine fusioncell||Pfc2 Pre1|Swap, click, drive.
Hover Seeder Drones|24|B|engine soil|so<=11|Pse2 Tso|They sow where boots can't go.
Wind Pump Array|17|B|engine power||Lp Pcr1|Water up, power out.
Hydrogen Fuel Plant|22|B|engine power|own.p|Pfc2 Pre1 V1|Split water, store sunshine.
Cable Car Lines|12|B|engine||Pcr2|“Roads? Where we’re going, we don’t need roads.”
Orbital Mirror Fragments|45|B|engine air|co<=8|Tco Tco Pre1 V2|A broken satellite, turned into a sunshade.
Remote Sensing Station|12|B|engine science||Sw D1|Seeing the whole valley at once.
Seismic Monitoring Grid|13|B|engine science||Pre1 D1|Listening to the ground breathe.
Copper Wire Harvest|14|B|engine recycling||Gre3 Pre1|Kilometres of it, in every wall.
Seed Genome Library|12|B|science soil||Pse2 D1|Every seed indexed, every seed loved.
University Ruins Reopened|15|B|science recycling||Lr D2 Pcr1|Lectures resume in Hall B. Mind the hole.
Climate Observatory|14|B|science air||Pcr1 VC|Measuring the sky's recovery.
Soil Chemistry Institute|22|B|science soil|syn.science>=2|Tso Pbc1 V1|Dirt, studied seriously.
Botanical Archive|9|B|science||D2 V1|Pressed flowers, precise notes.
Fusion Research Campus|26|B|science fusioncell power|syn.science>=2|Pfc3 V1|Clever people, very bright lights.
Grand Ecology Academy|28|B|science|syn.science>=4|D2 VS{syn.science:2} V1|Where every lesson is outdoors.
Atmospheric Chemistry Lab|20|B|science air|syn.science>=3|Tco D1 V1|Counting molecules, one breath at a time.
Hydrology Survey|10|B|science|we>=2|D2 Pcr1|Mapping every stream back to its source.
Mycology Research Hut|8|B|science soil||Pse1 D1|Mushrooms are smarter than they look.
Gene Bank Consortium|30|B|science|syn.science>=5|Pcr2 D1 V3|“Life, uh, finds a way.”
Bioreactor Prototype|17|B|science fusioncell||Pfc2 D1|Algae in a tube, power in a cell.
Marsh Reclamation|16|B|science||Lw D1|The study said wetland. So, wetland.
Riverside Hydro Dam|19|B|power||Lp Pfc1 Pcr1|The river pays rent now.
Solar Canopy Field|14|B|power||Lp Gfc4|Shade for sheep, power for people.
Reactor Cooling Ponds|18|B|power fusioncell|own.p|Pfc3 Gbc2|Warm water, happy frogs.
Tidal Lagoon Array|24|B|power|we>=3|Lp Pfc2 V1|Twice a day, like clockwork.
Mall Demolition Contract|11|B|recycling industry||Lr Pcr1|Last sale: everything must go.
Ruin Gardeners|13|B|recycling soil||Lr Pse1 Gse2|Flowers first, bricks later.
Glass Bottle Exchange|6|B|recycling||Pcr1 Gsa1|Ten bottles, one coin.
Terraced Hillsides|15|B|soil|so>=3|Pse2 V1|Steps of green up every slope.
Earthworm Revival|7|B|soil||Pse1 Gbc2|The real terraformers.
Retention Pond Network|14|B|soil||Lw Pse1|Catch the rain, keep the soil.
Pocket Forests|12|B|air||Lf Gse2|A forest the size of a tennis court.
Urban Canopy Initiative|16|B|air|co<=10|Lf Pcr1|Shade on every street.
Old-Growth Reserve|26|B|air|co<=6|Lf VS{f:3}|Some trees are older than the collapse.
Reed Bed Filters|13|B|air||Lw Gcr2|Plants that clean the water and the air.
Badger Crossing|15|B|wildlife||Lc Gse2|Tunnels under the road, finally.
Elk Migration Route|20|B|wildlife air|co<=9|Lc V1|The herds remember the old paths.
Riverside Hamlet|18|B|settlement||Ls Pse1|Twelve houses and a ferry.
Rail Town Revival|26|B|settlement industry||Ls Pcr2|The station clock works again.
Solar Village|21|B|settlement power|own.p|Ls Pcr2|Every roof a power plant.
Scavenger Outpost|19|B|settlement recycling||Ls Gsa3|Built from what was lying around.
Science Commune|25|B|settlement science||Ls D2 V1|Peer review at the dinner table.
Eco-Arcology|42|B|settlement engine air|co<=7|Ls Pcr3 V3|A city that breathes with the forest.
Floating Harbor Town|25|B|settlement|we>=4|Ls Pcr2 V1|Houses that rise with the water.
Great Smelting Complex|21|B|industry|own.p2|Psa4 V3|The biggest furnace in the valley, relit.
Valley Reforestation Act|50|B|soil air|co<=10|Lf Lf Tso V2|Two forests, one law, a whole valley of shade.
Continental Seed Network|67|B|soil science|syn.science>=3|Pse4 Tso Tso V4|Every valley sends its seeds to every other.
Scrap Harbour Shipyard|23|B|industry recycling||Psa2 Gsa4 Pcr1|Hulls cut up, hulls welded back.
Sawmill Cooperative|9|B|industry soil||Pse1 Pbc1|Only fallen trees, by rule.
Bicycle Factory|12|B|industry air||Pcr2 V1|The quietest traffic jam in history.
Blast Furnace Restart|8|B|industry|co>=10|Psa1 Gsa4 V-1|Loud, filthy and very productive.
River Barge Fleet|16|B|industry engine|we>=2|Pcr2 Pre1|The rivers are roads again.
Pioneer Birch Stands|10|B|||Lf|Birches always arrive first.
Reforestation Bonds|18|B|||Lf Pcr2|Invest in shade.
Memorial Garden|5|B|||V1 Gcr1|For the ones who planted before us.
Community Granary|7|B|||Pse1 Gcr2|Nobody goes hungry this winter.
Salvage Brokerage|10|A|industry||A{sa2:Gcr5}|Scrap bought low, sold high.
Night Shift Foundry|16|A|industry||A{cr4:Gsa3}|The furnace never sleeps.
Scrap Recycling Contracts|8|A|industry recycling||W{play.recycling:Gsa2}|Paid by the tonne.
Industrial Purchasing Office|9|A|industry||K{industry:1}|Bulk orders, bulk discounts.
Foreman's Guild|12|A|industry|syn.industry>=3|W{play.industry:Gcr2}|Every new line needs a foreman.
Robotic Welders|18|A|industry engine||A{re1:Gsa3}|Sparks without sweat.
Smelter Co-op|11|A|industry||A{sa3:Gre2,Gcr1}|Turning scrap into something rare.
Heavy Industry Lobby|10|A|industry|co<=11|K{industry:2} V-1|Friends in high places, smoke in the air.
Carbon Offset Exchange|7|A|industry air||W{anytrack.co:Gcr1}|Every breath of clean air pays a dividend.
Conveyor Logistics Hub|15|A|industry engine||K{industry:1} K{engine:1}|Everything arrives on time. Eventually.
Steelworks Union|17|A|industry|syn.industry>=4|W{play.industry:Gsa1,Gcr1}|Strong arms, stronger contracts.
Rail Museum|10|A|industry recycling||A{sa2:tok1} VT2|Every engine restored is a visitor magnet.
Plant Maintenance Guild|10|A|power industry||W{any.p:Gsa2}|Every new plant needs a mechanic.
Trading Post Settlement|27|A|settlement industry||A{sa1:Gcr3} Ls|“Greed, for lack of a better word, is good.”
Autonomous Haulers|16|A|engine industry||A{re1:Gsa2,Gcr1}|They drive themselves to the scrapyard.
Recycled Rail Network|26|A|industry engine|syn.industry>=2|A{:Gsa2} Pcr1|Old tracks, new freight.
Tool Lending Depot|9|A|industry||A{cr1:Gsa1} Gsa2|Return it by Friday, please.
Heavy Haul Contractors|16|A|industry||A{sa3:Gcr8}|If it fits on a truck, it moves.
Furnace Heat Exchange|11|A|industry fusioncell||A{sa2:Gfc4}|Waste heat, captured.
Scrap Metal Sculptors|12|A|industry recycling||A{sa4:tok1} VT1|Art made from the old world's bones.
Industrial Revival Fund|18|A|industry|syn.industry>=5|W{play.industry:D1}|“Was all this legal? Absolutely not.”
Drone Maintenance Bay|11|A|engine||K{engine:1}|Spare rotors on every shelf.
Rare Metal Exchange|9|A|engine||A{re1:Gcr4}|“Nobody knows if a stock is going to go up, down, sideways or in circles.”
Maglev Freight Line|16|A|engine|syn.engine>=2|W{play.engine:Gcr3}|Floating freight, silent and fast.
Mechanic Network|14|A|engine||A{sa3:Gre3}|Ask around. Someone has the part.
Satellite Uplink|14|A|engine science||W{play.science:Gre1}|The old satellites still answer.
Electric Bus Depot|9|A|engine air||W{any.s:Gcr3}|Every new town gets a bus stop.
Laboratory Robotics|12|A|science||K{science:2}|Pipettes that never get tired.
Carbon Vault|16|A|air engine||A{bc2:tok1} VT1|Carbon locked away for a thousand years.
Isotope Separators|15|A|fusioncell engine||A{fc3:Gre2}|Sorting atoms by weight.
Load Balancing Center|20|A|power engine|own.p|A{:Gfc2}|Not a single watt wasted.
Engine Rebuild Bay|20|A|engine|syn.engine>=3|A{re3:tok1} VT1 Pre1|Every rebuilt engine is a trophy.
Field Laboratory|16|A|science||A{:Fscience.cr2}|A tent, a microscope and endless questions.
Peer Review Board|10|A|science|syn.science>=2|K{science:1} W{rival.science:D1}|“I’m gonna make him an offer he can’t refuse.”
Seed Testing Plots|11|A|science soil||W{play.soil:Gse2}|Rows and rows of careful experiments.
Weather Station Network|10|A|science air||A{cr3:D2}|Tomorrow: clearing skies.
Research Grants Office|18|A|science|syn.science>=2|W{play.science:Gcr3}|Funding follows curiosity.
Archive Restoration|12|A|science recycling||W{play.recycling:D1}|Every ruin hides a notebook.
Think Tank|22|A|science||A{:D1} VS{syn.science:3}|Ideas, on tap.
Memory Archive|13|A|science||W{play.science:tok1} VT2|Remember everything, repeat nothing.
Citizen Science Network|8|A|science||W{play.science:Gcr1} D1|Thousands of volunteers with notebooks.
Long-Term Ecology Plots|14|A|science soil|syn.science>=2|A{:tok1} VT2|The best data takes decades.
Fusion Cell Exchange|8|A|fusioncell||A{fc2:Gcr4}|Charged cells, cash on delivery.
Cold Fusion Kiln|12|A|fusioncell soil||A{fc2:Gbc4}|A kiln that runs on borrowed sunlight.
Plasma Torch Recycler|13|A|fusioncell recycling||A{fc2:Gsa3}|Cuts through anything the old world built.
Fusion Grid Operator|20|A|fusioncell power|own.p|A{fc3:Gcr6}|Selling power to the whole valley.
Fusion Battery Farm|12|A|fusioncell||A{fc4:D2}|Rows of humming batteries.
Power Broker|10|A|power||K{power:2} W{any.p:Gcr3}|Knows every plant manager by name.
Worm Farm Cooperative|8|A|soil||A{se1:Gbc2}|Feed the worms, feed the soil.
Soil Restoration Fund|10|A|soil|so>=4|W{anytrack.so:Gcr2}|Every inch of topsoil pays back.
Rotational Grazing|16|A|soil|so>=5|A{se6:Tso}|Move the herd, heal the ground.
Seedling Nursery|14|A|soil||A{:tok1} VT2|A thousand saplings waiting for a home.
Bee Hive Collective|9|A|soil||W{any.f:tok1} VT3|Every new forest means more honey.
Wolf Return Charter|20|A|wildlife||Lc W{place.f:Gcr1}|The wolves came back, and the forests followed.
Museum of the Old World|14|A|recycling||W{play.recycling:tok1} VT1|Exhibit 1: a working toaster.
Storyteller's Circle|5|A|||W{play.E:Gcr1}|Every event becomes a story.
Wishing Well|4|A|||A{cr1:tok1} VT4|A coin for the future.
Community Toolshed|10|A|||K{all:1}|Everything is cheaper when you share.
Spring Rains|5|E|||Gse4 Gcr1|The first warm rain in years.
Lucky Find|2|E|||Gcr4|Someone forgot their wallet in 2041.
Supply Drop|8|E|||Gsa2 Gre1 Gcr3|“Life is like a box of chocolates. You never know what you’re gonna get.”
Barter Fair|4|E|||Gcr2 D1|Swap what you have for what you need.
Night Raid|6|E|||Qcr5|Quick, quiet and rude.
Sabotaged Pipeline|5|E|||Zfc2 Gcr2|Someone loosened the valves.
Bandit Toll|3|E|||Qsa3|Pay up or go around.
Hailstorm|4|E|||Xse5 Gcr1|Bad weather, worse for them.
Brush Fire|6|E|||Xse4 Gbc3|Small fire, big headache.
Windfall Harvest|10|E|||Gse6 Gcr3|More apples than baskets.
Scout Report|4|E|||D2|They found something over the ridge.
Old Bank Vault|9|E|||Gcr13|The vault opened. The money was still good.
Anonymous Donor|0|E|||Gcr2|No name, no strings.
Customs Embargo|7|E|||Zre1 Gcr4|Rare metals are not leaving this valley.
Seed Swap Meet|2|E|||Gse3|Bring a seed, take a seed.
Fuel Cache|5|E|||Gfc5 Gcr1|Sealed drums behind the old garage.
Volunteer Weekend|11|E|||Lf Gcr1|Bring gloves and a shovel.
Scrap Drive|4|E|recycling industry||Gsa4|Everyone brings one broken thing.
Demolition Day|7|E|recycling||Lr Gcr2|Stand back and cover your ears.
Bridge Salvage Teams|9|E|recycling engine||Lr Gre2|Steel cables hold more than bridges.
Factory Fire Sale|5|E|industry||Gsa2|Everything must go, including the doors.
Overtime Push|5|E|industry||Gsa2 D1|Just one more shift.
Rare Earth Strike|8|E|engine||Gre4|A seam of neodymium in the old quarry.
Prototype Unveiling|12|E|engine science||Gre2 D2|It sparked, but in a good way.
Breakthrough Paper|10|E|science|syn.science>=2|D3 V1|Published, peer-reviewed, celebrated.
Carbon Tax Rebate|10|E|air industry|co<=10|Gcr5 V1|Clean air finally pays.
Clean Air Day|10|E|air|co<=9|Gse8|You can see the mountains again.
Topsoil Delivery|14|E|soil|so<=9|Tso Gse2|Fresh earth by the truckload.
Fusion Breakthrough|10|E|fusioncell science||Gfc8 D1|Stable at last.
Grid Blackout|12|E|power|own.p|Bfc|Your lights stay on. Theirs don't.
Salvage Rights Auction|5|E|recycling||Qsa3 Gcr2|The highest bidder takes the scrapyard.
Leftover Warhead|8|E|||Lx Gsa3|Some things the old world left behind should have stayed buried.
Scrap Compost Digesters|9|A|recycling soil||A{sa2:Gbc3}|Rust, worms and a lot of patience.
Scrap-for-Seeds Market|8|A|industry||A{sa3:Gse3}|Two bolts for a bag of beans.
Rubble Haulers|9|A|industry recycling||A{sa2:Lr}|First the rubble, then the garden.
Lynx Reintroduction|17|B|wildlife air||Lc V1|Quiet paws in the new pines.
Beaver Dam Return|14|B|wildlife soil||Lw Pbc1|The best engineers never went to school.
Wildlife Census|5|E|wildlife science||D2 Gse1|Count the tracks, then count again.
Hydro Turbine Refit|12|B|power||Pfc1 Pcr1|Old turbine, new bearings.
Grid Tie-In Contract|6|E|power||Gfc3 Gcr2|Plug in, pay up.
Pylon Restringers|10|B|power||Pfc1 D1|Up the pole, along the wire.
Fusion Kiln Annex|13|B|fusioncell soil||Pfc1 Pbc2|The kiln never cools.
Ash Fertiliser Trade|9|A|soil||A{bc3:Gse3}|Grey ash, green shoots.
Terra Preta Beds|16|B|soil|so>=3|Tso Pbc1|Black earth, made by hand.
Leaf Litter Collective|11|B|soil recycling||Pbc1 Gbc3|Every autumn is a harvest.
Collapse Survey|5|E|recycling||Lr D1|Mark it, clear it, map it.
Fusion Desalination Works|14|A|fusioncell||A{fc6:Lw}|Salt out, marsh in.
Fusion Data Center|13|A|fusioncell science||A{fc5:D3}|Every answer costs a little sunshine.
Battery Bank|10|A|fusioncell power||Hfc|Charged today, spent whenever.
Fusion Overload|7|E|fusioncell power||Mfc3 Pfc-1|Red lights, full power, no regrets.
Plasma Grow Lamps|11|A|fusioncell soil||A{fc2:Gse4}|Midnight sun for midnight seedlings.
Peat Carbon Bank|12|A|soil||A{bc5:tok1} VT1|Carbon goes in and never comes out.
Controlled Burn|4|E|soil|own.f|Uf Gbc6 V1|Fire, but on purpose.
Compost Heap|10|A|soil||A{:Y2bc2}|Yesterday's plans, tomorrow's soil.
Mycelium Web|9|A|soil||W{anytrack.so:Gse2}|Underground, everyone is connected.
Grid Authority|16|B|power||VS2{p:1}|Every plant reports to the same desk.
Fusion Research Supercomputer|24|B|science power|own.p|D4 V2|It thinks faster than it cools.
Heated Greenhouse Domes|18|B|soil power|own.p|Pse3 Tso|Tomatoes in winter, courtesy of the reactor.
Fusion Suburb|24|B|settlement power|own.p2|Lz V1|Quiet streets, humming walls.
Hydro Cascade Dam|18|B|power||Lw Pfc2|Every step of the river turns a turbine.
Rain Garden Network|8|B|soil||Lw|Every gutter leads to a garden.
Flooded Quarry|10|E|recycling||Lw Gsa1|The pit filled up and the frogs moved in.
Cooling Lake Wetlands|12|B|power fusioncell|own.p|Lw Gfc3|Warm water, very happy reeds.
Bog Rewetting Works|12|A|soil||A{bc7:Lw}|Block the drains and let the bog breathe.
Heron Sanctuary|10|A|wildlife||W{any.w:Gcr2}|Stand still long enough and the herons return.
Night Market Heist|7|E|||J1|It was in your pocket a minute ago.
University Pilot Reactor|8|B|science power||C2:science Lp|Two theses went into the furnace. The reactor hums anyway.
Scrap Market Broker|10|A|recycling||A{dc1:Gcr3}|Everything has a price. Even that.
Reactor Fuel Sorting|11|A|fusioncell||A{dc1:Gfc3}|Old blueprints burn surprisingly hot.
Mulch Shredder|14|A|soil||A{dc2:Tso}|Paper, peel and plans: it's all the same to the worms.
Grid Overclock|7|B|power||C2 Pfc3|Red lights everywhere. Output doubled.
Fire Sale Auction|2|E|||C3 Gcr12|Everything must go. Especially the plans.
Power Survey|14|A|power||A{:Fpower.fc2}|Measure twice, wire once.
Seed Lottery|12|A|soil||A{:Fsoil.se2}|Plant it and see what comes up.
Bureaucratic Audit|4|E|||N1|Form 27B is missing. So is your plan.
Compost Collective|9|A|soil||W{discard:Gse2}|Nothing wasted, everything shared.`.split('\n').map(l=>{const[n,c,y,s,q,f,fl]=l.split('|');return{n,c:+c,y,s:s.split(' ').filter(Boolean),q,f:f.split(' ').filter(Boolean),fl}});
const D=[[1,0],[1,-1],[0,-1],[-1,0],[-1,1],[0,1]];
const shuf=a=>a.map(x=>[Math.random(),x]).sort((a,b)=>a[0]-b[0]).map(x=>x[1]);
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
let HELPFIRST=null,ME=0,NET=null,BOARD=null,PICKUI=false,RUNNING=false,UNDO=null,LASTCUR,HSORT=0,LASTMOVE=Date.now(); // ME = your seat in the game (0 in solo); NET = online lobby connection
let G,AC,MG,NAME=localStorage.ss_name||'',vol=+(localStorage.ss_vol??.15);const KV=.87,U=.22563,FY=129*U/46.5*KV,RI={cr:'Cr',sa:'Fe',re:'Re',se:'Sd',fc:'Fc',bc:'C'};

/* ---------- SOUND (synthesised, no files needed) ---------- */
function au(){if(!AC){AC=new(window.AudioContext||window.webkitAudioContext)();MG=AC.createGain();MG.gain.value=vol;MG.connect(AC.destination);amb()}AC.resume()}
const tone=(f,d,ty='sine',v=.2,sl=0,t0=0)=>{if(!AC)return;const t=AC.currentTime+t0,o=AC.createOscillator(),g=AC.createGain();o.type=ty;o.frequency.setValueAtTime(f,t);o.frequency.exponentialRampToValueAtTime(Math.max(30,f+sl),t+d);g.gain.setValueAtTime(v,t);g.gain.exponentialRampToValueAtTime(.001,t+d);o.connect(g);g.connect(MG);o.start(t);o.stop(t+d)};
const nz=(d,fc,v=.2,t0=0)=>{if(!AC)return;const n=AC.sampleRate*d,b=AC.createBuffer(1,n,AC.sampleRate),x=b.getChannelData(0);for(let i=0;i<n;i++)x[i]=Math.random()*2-1;const s=AC.createBufferSource(),f=AC.createBiquadFilter(),g=AC.createGain(),t=AC.currentTime+t0;s.buffer=b;f.type='lowpass';f.frequency.value=fc;g.gain.setValueAtTime(v,t);g.gain.exponentialRampToValueAtTime(.001,t+d);s.connect(f);f.connect(g);g.connect(MG);s.start(t)};
function amb(){ // soft wind + low drone + occasional birds
 const n=AC.sampleRate*4,b=AC.createBuffer(1,n,AC.sampleRate),x=b.getChannelData(0);let l=0;for(let i=0;i<n;i++){l=(l+.02*(Math.random()*2-1))/1.02;x[i]=l*3}
 const s=AC.createBufferSource(),f=AC.createBiquadFilter(),g=AC.createGain(),L=AC.createOscillator(),lg=AC.createGain();
 s.buffer=b;s.loop=true;f.type='lowpass';f.frequency.value=600;g.gain.value=.12;L.frequency.value=.12;lg.gain.value=.06;
 L.connect(lg);lg.connect(g.gain);s.connect(f);f.connect(g);g.connect(MG);s.start();L.start();
 [110,165].forEach(h=>{const o=AC.createOscillator(),q=AC.createGain();o.frequency.value=h;q.gain.value=.012;o.connect(q);q.connect(MG);o.start()});
 (function bird(){if(AC&&vol>0){const f=2200+Math.random()*1200;tone(f,.09,'sine',.03,400);tone(f*1.2,.09,'sine',.03,-300,.12)}setTimeout(bird,3500+Math.random()*6000)})()}
const SFX={w(){tone(420,.3,'sine',.25,-300);nz(.35,1200,.18);tone(700,.15,'sine',.08,-400,.08)},
f(){nz(.35,3000,.14);tone(523,.4,'triangle',.08);tone(659,.4,'triangle',.06,0,.1)},
s(){tone(98,.25,'square',.1);tone(147,.3,'triangle',.12,0,.05)},
p(){tone(180,.4,'sawtooth',.07,500)},c(){nz(.2,2000,.1);tone(587,.25,'triangle',.08)},
r(){nz(.3,500,.25);tone(70,.3,'square',.1)},
card(){[392,494,587,784].forEach((f,i)=>tone(f,.35,'triangle',.09,0,i*.06))},
err(){tone(130,.2,'sawtooth',.08)},
turn(){[523,784].forEach((f,i)=>tone(f,.45,'sine',.14,0,i*.14));tone(1047,.6,'triangle',.05,0,.28)},
end(){[392,523,659,784,1047].forEach((f,i)=>tone(f,1.1,'triangle',.1,0,i*.16));nz(.6,3000,.05)},gen(){[262,330,392,523].forEach((f,i)=>tone(f,.8,'sine',.1,0,i*.12))}};
const sfx=k=>{if(AC&&SFX[k])SFX[k]()};
function setVol(v){vol=v/100;localStorage.ss_vol=vol;if(MG)MG.gain.value=vol;$('#vl').textContent=v+'%'}
/* Settings → "Show discounts on cards": on = your cards show the price after your discounts, off = the printed price (you still pay the discounted price) */
let SHOWDISC=localStorage.ss_disc!=='0';
function setDisc(on){SHOWDISC=on;localStorage.ss_disc=on?'1':'0';if(G&&G.phase==='play'){renderUI();const p=G.ps[ME];if(p&&p.draft&&p.draft.length&&document.querySelector('#modal:not([hidden]) .drf'))draftUI()}}

/* ---------- BACKGROUND MOTES ---------- */
const cv=$('#bg'),cx=cv.getContext('2d'),M=Array.from({length:55},()=>({x:Math.random(),y:Math.random(),r:Math.random()*2+.5,s:Math.random()*.0004+.0001,p:Math.random()*6}));
(function loop(t){if(cv.width!=innerWidth||cv.height!=innerHeight){cv.width=innerWidth;cv.height=innerHeight}cx.clearRect(0,0,cv.width,cv.height);
 for(const m of M){m.y-=m.s;m.x+=Math.sin(t/2000+m.p)*.0003;if(m.y<0)m.y=1;cx.fillStyle=`rgba(220,255,200,${.25+.25*Math.sin(t/700+m.p)})`;cx.beginPath();cx.arc(m.x*cv.width,m.y*cv.height,m.r,0,7);cx.fill()}
 requestAnimationFrame(loop)})(0);

/* ---------- UI SKELETON ---------- */
const GEAR=`<svg viewBox="-16 -16 32 32" width="26" height="26" fill="none" stroke="currentColor"><circle r="12" stroke-width="4" stroke-dasharray="3.14 3.14"/><circle r="9.5" stroke-width="1.5"/><g fill="currentColor" stroke="none">${[0,72,144,216,288].map(a=>`<ellipse rx="3" ry="5.5" cy="-5" transform="rotate(${a})"/>`).join('')}</g></svg>`;
const LOGO=`<svg viewBox="-20 -20 40 40" width="40" height="40"><circle r="15" fill="none" stroke="#b7e08a" stroke-width="3" stroke-dasharray="70 30" stroke-linecap="round" transform="rotate(-60)"/><path d="M0 12V0" stroke="#b7e08a" stroke-width="3"/><path d="M0 0Q-12-2-10-12Q2-10 0 0Z" fill="#b7e08a"/><path d="M0 4Q10 3 9-6Q-1-4 0 4Z" fill="#b7e08a"/></svg>`;
const CBACK=`<img src="ui/logo-icon.png" alt="" width="50" height="50" style="width:50px;height:50px;object-fit:contain" onerror="this.outerHTML=LOGO"><b>Second Spring</b>`;
const LEAF=`<img src="ui/track-soil.svg" alt="Soil">`,DROP=`<img src="ui/track-wetlands.svg" alt="Wetlands">`;
$('#app').innerHTML=`<div id="stage"><div id="mist"></div><svg id="bd" viewBox="-252 -135 504 275"><defs><pattern id="stp" width="9" height="9" patternUnits="userSpaceOnUse" patternTransform="rotate(40)"><rect width="4" height="9" fill="#f6ffbf" opacity=".7"><animate attributeName="x" from="0" to="9" dur="1.1s" repeatCount="indefinite"/></rect></pattern></defs><g id="cells"></g><g id="rises" pointer-events="none"></g><g id="badges" pointer-events="none"></g><g id="fx"></g></svg></div>
<div id="logo"><img src="ui/logo-icon.png" alt="" width="46" height="46" style="width:46px;height:46px;object-fit:contain" onerror="this.outerHTML=LOGO"><span>Second Spring</span></div><div id="top" class="panel"></div><div id="corps"></div>
<div id="cnt"><button id="gear" title="Settings" onclick="setp()"><img src="ui/gear.png" alt="" width="46" height="46" style="width:46px;height:46px;display:block" onerror="this.outerHTML=GEAR"></button></div>
<div id="set" class="panel" hidden></div><div id="tab"></div><div id="ask" hidden></div>
<div id="sec"><h3>The returning world</h3><p id="log"></p></div>
<div id="deck"></div><div id="played" onclick="showPlayed()" title="Your played cards"></div><div id="std"></div><div id="res" class="panel"></div>
<div id="gen"></div><div id="hand" class="panel"></div><div id="foot1">SS—2300</div><div id="foot2">Private table · <span id="pn"></span> players</div>
<div id="lob"></div><div id="modal" hidden></div>`;

/* ---------- RULES ---------- */
const nb=c=>D.map(d=>G.map[(c.q+d[0])+','+(c.r+d[1])]).filter(Boolean);
const valid=(t,p)=>{if(t=='u'){const o=(p||G.ps[G.cur]||{}).i;return G.cells.filter(c=>c.t=='f'&&c.o===o)} // u = one of your own Forests (Controlled Burn removes it)
 if(t=='z')t='s'; // z = Fusion Suburb: placed like a Settlement
 let v=G.cells.filter(c=>t=='r'?c.t=='R':!c.t);if(t=='s')v=v.filter(c=>!nb(c).some(n=>n.t=='s')); // a Settlement can't touch another Settlement
 if(t=='c'){const w=v.filter(c=>nb(c).some(n=>n.t=='f'));if(w.length)return w}return v};
const myTurn=()=>G&&G.phase==='play'&&G.cur===ME&&G.ps[ME]&&!G.ps[ME].bot;
const busy=()=>!G||G.pend.length>0||!myTurn()||G.over||!!(G.ps[ME].draft&&G.ps[ME].draft.length);
/* discounts from your Active cards and your corporation: K{industry:2} = Industry cards cost 2 less, K{all:1} = every card, K{E:2} = Event cards (E/B/A = card type) */
/* discList = every discount that applies, with where it comes from (shown on the payment window); disc = their sum */
function discList(p,cd){const l=[];for(const[n,f]of[...(p.tab||[]).map(id=>[CARDS[id].n,CARDS[id].f]),[p.c&&p.c.n,corpFx(p)]])for(const t of f){const m=t.match(/^K\{(\w+):(\d+)\}$/);if(m&&(m[1]=='all'||m[1]==cd.y||cd.s.includes(m[1])))l.push({n,v:+m[2]})}return l}
const disc=(p,cd)=>discList(p,cd).reduce((d,x)=>d+x.v,0);
const cost=(p,cd)=>Math.max(0,cd.c-disc(p,cd));
const ownT=(p,t)=>G.cells.filter(c=>c.t==t&&c.o===p.i).length;
/* requirements: track levels (co>=8, so<=7, we>=2), synergy cards already played (syn.science>=3) or owning a Fusion Plant (own.p) */
function reqOk(p,cd){const r=cd.q;if(!r)return true;{const o=r.match(/^own\.(\w)(\d*)$/);if(o)return ownT(p,o[1])>=(+o[2]||1)} // own.p = own a Fusion Plant, own.p2 = own 2, own.f = own a Forest
 const m=r.match(/^(co|so|we|syn\.(\w+))(>=|<=)(\d+)$/);if(!m)return true;
 const v=m[2]?(p.sp&&p.sp[m[2]])||0:G.t[m[1]],n=+m[4];return m[3]=='>='?v>=n:v<=n}
/* a card can be played when its requirement is met, it can be paid for, and every tile it places has a free hex (a ruin card needs a ruin left) */
const canPlay=(p,cd)=>reqOk(p,cd)&&cd.f.every(t=>t[0]=='L'?valid(t[1],p).length>0:t[0]=='U'?valid('u',p).length>0:t[0]=='C'?discOk(p,cd,parseInt(t.slice(1)),t.split(':')[1]):true)&&pay(p,cd,0);
const discOk=(p,cd,n,alt)=>{const o=p.hand.filter(id=>CARDS[id]!==cd);return o.length>=n||(!!alt&&o.some(id=>CARDS[id].s.includes(alt)))}; // C2: you need 2 OTHER cards in hand (C2:science: or 1 Science card)
const TR0=10; // everyone starts with this terraform rating; only TR gained above it scores victory points
const score=p=>p.tr-TR0+p.vp+cardVP(p)+G.cells.reduce((s,c)=>c.o===p.i?s+(c.t=='s'?nb(c).filter(n=>n.t=='f'||n.t=='w').length+(c.pb?2*nb(c).filter(n=>n.t=='p').length:0):c.t=='c'?nb(c).filter(n=>n.t=='f'||n.t=='w').length:0):s,0);
const over=()=>G.t.co==0&&G.t.so>=14&&G.t.we>=9;
const log=s=>{G.log.unshift(s);G.log.length=Math.min(G.log.length,4)};
/* a card name in "The returning world": coloured and clickable; the click shows the card big until you click again */
const PRICY=35; // cards whose printed cost is this or more show their name in lilac in "The returning world"
const clink=id=>`<span class="lgc${CARDS[id].c>=PRICY?' pricy':''}" onclick="logCard(${id})">${esc(CARDS[id].n)}</span>`;
function logCard(id){const cd=CARDS[id];if(!cd||!G)return;document.querySelector('.lgv')?.remove();const el=document.createElement('div');el.className='lgv';el.title='Click to close';
 el.innerHTML=`<div class="pcw">${cardHTML(cd,G.ps[ME]||{c:{n:''}},{full:1})}</div>`;el.onclick=()=>el.remove();document.body.append(el)}
/* game-end points printed on cards: VS{syn.science:2} = 1 per 2 Science cards played, VS{f:3} = 1 per 3 Forests owned, VT2 = 1 per 2 tokens on the card */
function cardVP(p){let v=0;for(const[id,f]of[...p.tab.map(id=>[id,CARDS[id].f]),['corp',corpFx(p)]])for(const t of f){let m;
 if(m=t.match(/^VS(\d*)\{(.+):(\d+)\}$/)){const k=m[2],n=k.startsWith('syn.')?(p.sp[k.slice(4)]||0):ownT(p,k);v+=(+m[1]||1)*Math.floor(n/+m[3])}
 else if(t=='VC')v+=(G.t.co==0?1:0)+(G.t.so>=14?1:0)+(G.t.we>=9?2:0) // Climate Observatory
 else if(m=t.match(/^VT(\d+)$/))v+=Math.floor(((p.tok||{})[id]||0)/+m[1])}return v}
/* the deck: when it runs out, the discard pile (cards not kept from the 5 seen each generation) is shuffled back in */
const deal1=()=>{if(!G.deck.length&&G.disc&&G.disc.length){G.deck=shuf(G.disc);G.disc=[];log('The discard pile is shuffled into the deck')}return G.deck.pop()};
/* tile limits: you can have at most this many Settlements / Wildlife Corridors. Counts tiles you own + cards in your hand and draft that place one.
   The more you have, the rarer those cards get when YOU draw: 0 → normal, 1 → 2/3 chance, 2 → 1/3, 3 → never. A skipped card goes to the bottom of the deck for others. */
const TILE_CAP={s:3,c:3};
const placesT=(id,t)=>CARDS[id].f.includes('L'+t)||(t=='s'&&CARDS[id].f.includes('Lz')); // Fusion Suburb (Lz) counts as a Settlement
const capHave=(p,t)=>ownT(p,t)+[...p.hand,...(p.draft||[])].filter(id=>placesT(id,t)).length;
const keepOdds=(p,id)=>{let k=1;for(const t in TILE_CAP)if(placesT(id,t))k=Math.min(k,Math.max(0,TILE_CAP[t]-capHave(p,t))/TILE_CAP[t]);return k};
const deal=p=>{if(!p)return deal1();const skip=[];let c=null,n=G.deck.length+((G.disc&&G.disc.length)||0);
 while(n-->0){const d=deal1();if(d==null)break;if(Math.random()<keepOdds(p,d)){c=d;break}skip.push(d)}G.deck.unshift(...skip);return c};
const draw=(p,n)=>{const h=p.hand.length;while(n-->0){const c=deal(p);if(c==null)break;p.hand.push(c)}if(!p.bot&&G&&G.ps[ME]===p)deckAnim(p.hand.length-h)};
/* card actions: A{fc4:Tco} = pay 4 Fusion Cells, lower CO2 by 1. Once per generation */
const aparse=id=>{const t=CARDS[id].f.find(t=>t.startsWith('A{'));if(!t)return null;const[c,g]=t.slice(2,-1).split(':');return{c:c?c.split(','):[],g:g.split(',')}};
const canAct=(p,id)=>{const a=aparse(id);return!!a&&a.c.every(x=>x.startsWith('dc')?p.hand.length>=+x.slice(2):p.res[x.slice(0,2)]>=+x.slice(2))};
/* other resources that can pay for a card: Salvage 2 for Industry, Rare mineral 3 for Engine (a corporation's pv can raise that, e.g. Ironvale: Salvage 3) */
const payWays=(p,cd)=>{const w=[];for(const k of cd.s){const y=SYN[k];if(y&&y.pay&&!w.some(x=>x.r==y.pay))w.push({r:y.pay,v:(p.c.pv&&p.c.pv[y.pay])||y.v})}return w};
/* how a card is paid: u = resources used, cr = Credits still needed. With no plan it uses as much of the other resources as helps (the old automatic way) */
function payPlan(p,cd,plan){let n=cost(p,cd);const u={};for(const{r,v}of payWays(p,cd)){const k=n<=0?0:Math.max(0,Math.min(p.res[r],plan?(plan[r]||0):Math.ceil(n/v)));u[r]=k;n-=k*v}return{u,cr:Math.max(0,n)}}
function pay(p,cd,go,plan){const{u,cr}=payPlan(p,cd,plan);if(p.res.cr<cr)return false;if(go){for(const r in u)p.res[r]-=u[r];p.res.cr-=cr}return true}
function track(p,t){let m=false;if(t=='co'){if(G.t.co>0){G.t.co--;p.tr++;m=true}}else if(G.t[t]<(t=='so'?14:9)){G.t[t]++;p.tr++;m=true}if(m)fire({k:'track',t},p)}
/* triggers on Active cards and corporations: W{play.industry:Gcr2} etc. src = the card that caused it (a card never triggers itself). track.so = you raise Soil */
function fire(ev,a,src){for(const q of G.ps){if(!q)continue;for(const[id,f]of[...q.tab.map(id=>[id,CARDS[id].f]),['corp',corpFx(q)]]){if(id===src)continue;for(const t of f){if(!t.startsWith('W{'))continue;
 const[w,g]=t.slice(2,-1).split(':'),[k,x]=w.split('.');
 const hit=k=='play'?q===a&&ev.k=='play'&&(x=='E'?ev.cd.y=='E':ev.cd.s.includes(x)):k=='place'?q===a&&ev.k=='place'&&ev.t==x:k=='any'?ev.k=='place'&&ev.t==x:k=='anytrack'?ev.k=='track'&&ev.t==x:k=='track'?q===a&&ev.k=='track'&&ev.t==x:k=='rival'?q!==a&&ev.k=='play'&&ev.cd.s.includes(x):k=='discard'?q===a&&ev.k=='discard':false;
 if(hit)run(q,g.split(','),id)}}}}
/* cards that hit a rival: Q steals, X takes resources away, Z takes production away. You choose the rival; bots pick the one with the most */
function rival(p,a,r,n){const rs=G.ps.filter(x=>x&&x!==p);if(!rs.length)return;
 if(p.bot){const t=rs.reduce((b,x)=>(a=='Z'?x.pr[r]:x.res[r])>(a=='Z'?b.pr[r]:b.res[r])?x:b);hitRival(p,a,r,n,t)}else G.pend.push({rv:a,r,n})}
function hitRival(p,a,r,n,t){if(a=='Z')t.pr[r]=Math.max(Math.min(0,t.pr[r]),t.pr[r]-n);else{const k=Math.min(n,t.res[r]);t.res[r]-=k;if(a=='Q')p.res[r]+=k}
 log(`${lname(p)} ${a=='Q'?'stole from':'hit'} ${lname(t)}`)}
function q(p,t){if(p.bot){const c=bpick(p,t);if(c)place(p,c,t)}else G.pend.push(t)}
/* runs effects; id = the card they come from (needed for tokens). Actions, triggers, discounts and game-end points are skipped here */
function run(p,f,id){for(const k of f){const a=k[0],b=k.slice(1);
 if(a=='C'){const[n,x]=b.split(':');discardCost(p,+n,'',CARDS[id]?CARDS[id].n:'',x||'');continue} // C2: discard 2 other cards (C2:science = or just 1 Science card)
 if(a=='J'||a=='N'){handRival(p,a,+b);continue} // J1 steal / N1 make a rival discard, a random card from their hand
 if(k.startsWith('tok')){p.tok[id]=(p.tok[id]||0)+ +k.slice(3)}
 else if(a=='P')p.pr[b.slice(0,2)]+=+b.slice(2);
 else if(a=='G'){const m=b.match(/^(\w\w)(-?\d+)(\/t)?$/);p.res[m[1]]+=+m[2]*(m[3]?G.cells.filter(c=>c.t&&c.t!='R'&&c.o===p.i).length:1)}
 else if(a=='T')track(p,b);else if(a=='L')q(p,b);else if(a=='D')draw(p,+b);else if(a=='V'&&/^-?\d+$/.test(b))p.vp+=+b;
 else if(a=='Q'||a=='X'||a=='Z')rival(p,a,b.slice(0,2),+b.slice(2))
 else if(a=='U')q(p,'u') // Uf: remove one of your Forests
 else if(a=='M'){const r=b.slice(0,2);p.res[r]+=+b.slice(2)*Math.max(0,p.res[r])} // Mfc3: gain 3x the Fusion Cells you have now
 else if(a=='B')blackout(p,b) // Bfc: every rival loses all of it, you gain half
 else if(a=='S')seek(p,b) // Sw: take the next card from the deck that places that tile
 else if(a=='F')gamble(p,b,id) // Fscience.cr2: draw 1, keep it if Science, otherwise discard it for 2 Cr
 else if(a=='Y'){const m=b.match(/^(\d+)(\w\w)(\d+)$/);compost(p,+m[1],m[2],+m[3])}}} // Y2bc3: discard up to 2 cards, 3 Biochar each
/* new card effects (Grid Blackout, Remote Sensing Station, Field Laboratory, Compost Heap) */
function blackout(p,r){let n=0;for(const t of G.ps)if(t&&t!==p){n+=t.res[r];t.res[r]=0}p.res[r]+=Math.floor(n/2);log(`${lname(p)}: blackout, rivals lost ${n} ${R[r]}`)}
const placesTile=(id,t)=>CARDS[id].f.some(x=>x=='L'+t||x.includes(':L'+t+'}')||x.includes(':L'+t+','));
function seek(p,t){for(const pile of[G.deck,G.disc])for(let i=pile.length-1;i>=0;i--)if(placesTile(pile[i],t)){const id=pile.splice(i,1)[0];p.hand.push(id);log(`${lname(p)} found ${clink(id)}`);if(!p.bot&&G.ps[ME]===p)deckAnim(1);return}}
function gamble(p,b,src){const[x,g]=b.split('.'),c=deal1();if(c==null)return;anim({k:'F',p:p.i,id:c,ok:CARDS[c].s.includes(x),g,src});if(CARDS[c].s.includes(x)){p.hand.push(c);if(!p.bot&&G.ps[ME]===p)deckAnim(1);log(`${lname(p)} kept ${clink(c)}`)}else{G.disc.push(c);p.res[g.slice(0,2)]+=+g.slice(2);log(`${lname(p)} discarded ${clink(c)}`)}}
function compost(p,n,r,v){if(!p.hand.length)return;if(p.bot){const ids=[...p.hand].sort((a,b)=>bv(p,a)-bv(p,b)).slice(0,Math.min(n,Math.max(0,p.hand.length-3)));compostDo(p,ids,r,v)}else G.pend.push({dc:n,r,v})}
function compostDo(p,ids,r,v,sci){let n=0,hit=false;for(const id of ids){const i=p.hand.indexOf(id);if(i>=0){p.hand.splice(i,1);G.disc.push(id);n++;if(r)p.res[r]+=v;if(sci&&CARDS[id].s.includes(sci))hit=true}}
 if(n)log(`${lname(p)} ${r?'composted':'discarded'} ${n} card${n>1?'s':''}`);for(let k=0;k<n;k++)fire({k:'discard'},p);
 if(hit){draw(p,1);log(`${lname(p)} drew 1 card (a ${SYN[sci].n} card was discarded)`)}}
/* a discard that is a COST (C2, A{dc1:...}): exactly n cards. Bots throw away their least useful cards */
function discardCost(p,n,sci,why,alt){n=Math.min(n,p.hand.length);if(!n)return;
 if(p.bot){const low=ids=>[...ids].sort((a,b)=>bv(p,a)-bv(p,b)),s=alt?p.hand.filter(id=>CARDS[id].s.includes(alt)):[];
  compostDo(p,s.length?low(s).slice(0,1):low(p.hand).slice(0,n),'',0,sci);return} // bots pay with 1 Science card when they can
 G.pend.push({dc:n,ex:1,sci,why,alt})}
const discDone=(p,it)=>{const need=Math.min(it.dc,p.hand.length);return CSEL.length==need||(!!it.alt&&CSEL.length==1&&CARDS[CSEL[0]].s.includes(it.alt))}; // the chosen cards pay the cost
/* Night Market Heist (J) and Bureaucratic Audit (N): a random card from a rival's hand. You choose the rival; bots pick the one with the most cards */
function handRival(p,a,n){const rs=G.ps.filter(x=>x&&x!==p);if(!rs.length)return;
 if(p.bot){const t=rs.reduce((b,x)=>x.hand.length>b.hand.length?x:b);for(let k=0;k<n;k++)handHit(p,a,t,Math.floor(Math.random()*t.hand.length))}else G.pend.push({rv:a,n})}
function handHit(p,a,t,i){if(!t.hand.length){log(`${lname(t)} had no cards to ${a=='J'?'steal':'lose'}`);return null}const before=t.hand.length,id=t.hand.splice(i,1)[0];
 if(a=='J'){p.hand.push(id);log(`${lname(p)} stole a card from ${lname(t)}`)}else{G.disc.push(id);log(`${lname(t)} discarded ${clink(id)} (${lname(p)})`)}
 anim({k:a,p:p.i,t:t.i,id,n:before});return id}
/* shared animation events: every player's browser shows the new ones (Field Laboratory checks, steals) */
function anim(e){G.anim=[...(G.anim||[]).slice(-7),{...e,s:G.aseq=(G.aseq||0)+1}]}
function place(p,c,t){
 if(t=='u'){c.t=null;c.o=null} // Controlled Burn: your Forest is removed, the hex is empty again
 else if(t=='x'){c.t='R';c.o=null} // a bomb: the hex becomes a Ruin that nobody owns
 else if(t=='r'){c.t=null;p.res.sa+=3;fire({k:'place',t},p)}
 else{if(t=='z'){c.pb=1;t='s'} // Fusion Suburb: a Settlement that also scores 2 VP per touching Fusion Plant
  c.t=t;c.o=p.i;
  if(t=='f'){track(p,'co');p.res.se+=2*nb(c).filter(n=>n.t=='w').length}
  if(t=='w')track(p,'we');
  if(t=='p'){p.pr.fc++;if(nb(c).some(n=>n.t=='s'))p.pr.cr++}
  fire({k:'place',t},p)}
 fx(c,t);sfx(t=='x'||t=='u'?'r':t);log(`${lname(p)}: ${LN[t]}`);render()}
function play(p,hi,plan){const id=p.hand[hi],cd=CARDS[id];pay(p,cd,1,plan);p.hand.splice(hi,1);if(cd.y!='E')p.tab.push(id);else(p.ev||(p.ev=[])).push(id); // p.ev = your played Events, only for showing them
 (p.po||(p.po=[])).push(id); // p.po = every card you played, in the order you played them (for the player profile)
 for(const k of cd.s)p.sp[k]=(p.sp[k]||0)+1; // synergy cards played, for requirements and scoring
 G.pl=[...(G.pl||[]).slice(-7),{s:G.pseq=(G.pseq||0)+1,p:p.i,id}]; // recent plays (shared online), so other players can be shown the card
 log(`${lname(p)} played ${clink(id)}`);sfx('card');run(p,cd.f.filter(t=>!/^([AWK]\{|VS|VT)/.test(t)),id);fire({k:'play',cd},p,id)}
function act(p,id){if(p.used.includes(id)||!canAct(p,id))return;const a=aparse(id);for(const x of a.c)if(x.startsWith('dc'))discardCost(p,+x.slice(2),'',CARDS[id].n);else p.res[x.slice(0,2)]-=+x.slice(2);p.used.push(id);run(p,a.g,id);sfx('card')}
const STD={
f:{l:'8 Seeds → Forest',ok:p=>p.res.se>=8,go:p=>{p.res.se-=8;q(p,'f')}},
so:{l:'8 Biochar → +1 Soil',ok:p=>p.res.bc>=8&&G.t.so<14,go:p=>{p.res.bc-=8;track(p,'so')}}};

/* ---------- BOTS ---------- */
const W={cr:1.2,sa:.4,re:.7,se:.8,fc:.7,bc:1};
function val(cd){const L=Math.min(7,Math.max(1,13-G.gen));let v=0;
 for(const k of cd.f){const a=k[0],b=k.slice(1),n=parseInt(b.slice(2));
  if(k.startsWith('A{'))v+=L*.9;else if(k.startsWith('W{'))v+=L*.7;else if(k.startsWith('K{'))v+=parseInt(k.split(':')[1])*(k.includes('all')?1.4:.6)*L*.4;
  else if(k.startsWith('VS'))v+=6;else if(k.startsWith('VT'))v+=3;
  else if(a=='P')v+=W[b.slice(0,2)]*n*L*.55;else if(a=='G')v+=W[b.slice(0,2)]*n*(b.endsWith('/t')?5:1)*.8;
  else if(a=='T')v+=(b=='co'?G.t.co>0:b=='so'?G.t.so<14:G.t.we<9)?5:0;else if(a=='L')v+={f:5,w:5,s:4,p:3,c:2.5,r:2,x:1,z:5}[b];else if(a=='D')v+=+b*1.5;else if(a=='V')v+=+b*3;
  else if(a=='Q'||a=='X'||a=='Z')v+=W[b.slice(0,2)]*n*(a=='Z'?2:.7)+1;
  else if(a=='C')v-=parseInt(b)*.3;else if(a=='J')v+=3;else if(a=='N')v+=1.5;else v+=1}
 return v}
/* a bot keeps the best cards it sees: 5 of 10 at the start, 3 of 5 each generation (p.keep says how many) */
const bv=(p,id)=>val(CARDS[id])/(1+cost(p,CARDS[id])/12);
function botDraft(p){keepDraft(p,[...p.draft].sort((a,b)=>bv(p,b)-bv(p,a)).slice(0,p.keep||3))}
const DRAFT_CR=2; // Credits for each card you leave in a generation draft (not in the starting 10 → 5)
const skipOk=p=>(p.keep||3)===3;
function keepDraft(p,keep){if(skipOk(p))p.res.cr+=DRAFT_CR*Math.max(0,Math.min(3,p.draft.length)-keep.length);p.hand.push(...keep);G.disc.push(...p.draft.filter(x=>!keep.includes(x)));p.draft=null}
function bpick(p,t){let best,bs=-9;for(const c of valid(t,p)){const n=nb(c);let s=Math.random()*1.5;
 if(t=='s'||t=='z')s+=n.filter(x=>x.t=='f'||x.t=='w').length*2+(t=='z'?n.filter(x=>x.t=='p').length*2:0);
 else if(t=='u')s-=n.filter(x=>(x.t=='s'||x.t=='c')&&x.o===p.i).length*3;
 else if(t=='f'||t=='w')s+=n.filter(x=>x.t=='s'&&x.o===p.i).length*2.5+n.filter(x=>x.t=='s').length;
 else if(t=='c')s+=n.filter(x=>x.t=='f').length;else if(t=='r')s+=n.filter(x=>!x.t).length*.3;else if(t=='x')s+=n.filter(x=>x.o!=null&&x.o!==p.i).length*2;
 if(s>bs){bs=s;best=c}}return best}
async function botTurn(p){const g=G;if(p.draft&&p.draft.length)botDraft(p);
 for(let n=0;n<6;n++){const o=[];
  p.hand.forEach((id,hi)=>{const cd=CARDS[id];if(canPlay(p,cd))o.push({v:val(cd)/(1+cost(p,cd)/12),go:()=>play(p,hi)})});
  for(const k in STD)if(STD[k].ok(p)&&!(k=='w'&&p.res.cr<30)&&!(k=='r'&&(p.res.sa>1||p.res.cr<12)))o.push({v:{f:2.4,so:2.6,w:1.1,r:.5}[k],go:()=>{STD[k].go(p)}});
  for(const id of p.tab)if(!p.used.includes(id)&&canAct(p,id)){const g=aparse(id).g.join(','),v=/Tco/.test(g)?(G.t.co>0?4:0):/Tso/.test(g)?(G.t.so<14?4:0):g.includes('tok')?2:1.5;if(v)o.push({v,go:()=>act(p,id)})}
  if(!o.length)return;o.sort((a,b)=>b.v-a.v);
  const c=Math.random()<.2&&o[1]?o[1]:o[0];if(c.v<.35)return; // 20% of the time takes 2nd best: beatable
  await sleep(750);if(G!==g)return;c.go();render()}}

/* ---------- GAME FLOW ---------- */
let NB=3;
function mk(i,ci,bot,name){const c=CORPS[ci],p={i,ci,c,bot,name:name||'',tr:TR0,vp:0,hand:[],tab:[],ev:[],used:[],tok:{},sp:{},draft:null,
 res:{cr:c.cr,sa:0,re:0,se:0,fc:0,bc:0,...c.st},pr:{cr:0,sa:0,re:0,se:0,fc:0,bc:0,...c.pr}};
 p.draft=[];for(let k=0;k<10;k++){const d=deal(p);if(d!=null)p.draft.push(d)}p.keep=5;for(let k=0;k<(c.cards||0);k++){const d=deal(p);if(d!=null)p.hand.push(d)}if(bot)botDraft(p);return p} // everyone starts by seeing 10 cards and keeping 5
const modal=h=>{const m=$('#modal');m.onclick=null;m.innerHTML=h;m.hidden=false},closeModal=()=>{$('#modal').hidden=true};
const chips=c=>[`<b>${c.cr}</b> Credits`,...Object.entries(c.st||{}).map(([k,v])=>`<b>${v}</b> ${R[k]}`),...Object.entries(c.pr||{}).map(([k,v])=>`<b>+${v}</b> ${R[k]} prod`)].map(x=>`<span>${x}</span>`).join('');
/* names = the people in the game (seats 0,1,...); bots take the seats after them */
function start(nb,code,names){au();LASTCUR=undefined;UNDO=null;MYPICK=null;names=names&&names.length?names:[myName()];
 const seats=[...names.map(n=>({name:n,bot:false})),...Array.from({length:nb},()=>({name:'',bot:true}))],cs=shuf(CORPS.map((_,i)=>i));
 G={code,nb,gen:1,t:{co:14,so:0,we:0},pend:[],log:[],cells:[],map:{},ps:seats.map(()=>null),deck:shuf(CARDS.map((_,k)=>k)),disc:[],over:false,cur:null,ti:0,phase:'pick',
  seats,offers:seats.map((_,s)=>cs.slice(s*3,s*3+3))}; // every seat gets its own 3 corporations: 12 corporations, 4 seats, nobody shares one
 for(let r=-4;r<=4;r++)for(let q=Math.max(-4,-r-4);q<=Math.min(4,-r+4);q++){const c={id:G.cells.length,q,r,x:HCOL*(q+r/2),y:HROW*r,t:null};G.cells.push(c);G.map[q+','+r]=c}
 shuf(G.cells).slice(0,8).forEach(c=>c.t='R');
 buildBoard();document.body.className='picking';pickScreen();share()}
function buildBoard(){
 const P=hpts(HEX);G.cells.forEach(c=>{c.x=HCOL*(c.q+c.r/2);c.y=HROW*c.r});['cells','rises','badges','fx'].forEach(id=>document.getElementById(id).setAttribute('transform',`scale(${BSC})`));
 if(!document.getElementById('ti-blank'))document.querySelector('#bd defs').insertAdjacentHTML('beforeend',`<clipPath id="hexclip"><polygon points="${hpts(HEX)}"/></clipPath><clipPath id="riseclip"><path clip-rule="evenodd" d="M-400 -400H400V400H-400Z M${HEX.map(p=>p[0].toFixed(2)+' '+p[1].toFixed(2)).join(' L')}Z"/></clipPath>`+Object.keys(TILEDATA).filter(n=>n!='blank').map(n=>`<image id="ti-${n}" href="tile-art/props/${n}.png" x="${(-150.5*HPS).toFixed(2)}" y="${(-138.5*HPS).toFixed(2)}" width="${(300*HPS).toFixed(2)}" height="${(268*HPS).toFixed(2)}"/>`).join(''));
 $('#rises').innerHTML=G.cells.map(c=>`<g id="r${c.id}" transform="translate(${c.x},${c.y})"></g>`).join('');$('#badges').innerHTML=G.cells.map(c=>`<g id="b${c.id}" transform="translate(${c.x},${c.y})"></g>`).join('');
 $('#cells').innerHTML=G.cells.map(c=>`<g id="h${c.id}" class="cell" transform="translate(${c.x},${c.y})" onclick="clk(${c.id})"><title></title><g class="gr">${groundSVG(c.id)}</g><polygon class="hx" points="${P}"/><g class="tl"></g><polygon class="hl" points="${P}" fill="url(#stp)"/><polygon class="hb" points="${P}"/></g>`).join('');
 G.cells.forEach(c=>{delete c.dk;drawCell(c)});BOARD=G.code;$('#lob').hidden=true;$('#set').hidden=true}
/* corporation choice: everyone chooses at the same time from their own 3 (G.offers[seat]); when the last person has chosen, each bot takes one of its 3 */
function pickScreen(){PICKUI=true;
 if(!tutSeen()&&HELPFIRST!==G.code){HELPFIRST=G.code;help(true);return} // your first game in this browser: show the How to play tutorial first
 if(document.querySelector('#modal:not([hidden]) .tut.first'))return; // still reading it: don't cover it
 if(!G.ps[ME])showPick();
 else modal(`<div class="pickp"><h2>Choose your corporation</h2><p>Waiting for <b>${G.seats.map((x,i)=>!x.bot&&!G.ps[i]?esc(x.name):null).filter(x=>x).join(', ')}</b> to choose a corporation…</p></div>`)}
function showPick(){modal(`<div class="pickp"><h2>Choose your corporation</h2><p>Three charters were offered to you. The other corporations go to your rivals.</p><div class="cards3">${G.offers[ME].map(ci=>{const c=CORPS[ci];return corpCardHTML(c,ci)}).join('')}</div></div>`)}
/* MYPICK = your choice, kept in this browser: if another player saved the game at the same moment, your save is refused, and applyState chooses again on the newer game */
let MYPICK=null;
function choose(ci){if(!G||G.phase!=='pick'||G.ps[ME]||!G.offers[ME].includes(ci))return;MYPICK={k:G.code,ci};
 G.ps[ME]=mk(ME,ci,false,G.seats[ME].name);
 if(G.seats.some((x,i)=>!x.bot&&!G.ps[i])){pickScreen();share();return} // someone is still choosing
 G.seats.forEach((x,i)=>{if(x.bot)G.ps[i]=mk(i,G.offers[i][Math.floor(Math.random()*G.offers[i].length)],true)});
 G.phase='play';G.ti=0;G.cur=order()[0].i;PICKUI=false;
 document.body.className='';closeModal();log('Generation 1 begins');sfx('card');render();runBots()}
function adv(){while(G.pend.length&&typeof G.pend[0]=='string'&&!valid(G.pend[0]).length)G.pend.shift();
 if(TABLET&&typeof G.pend[0]=='string'&&myTurn())$('#hand').classList.remove('open'); // TABLET: a tile to place, so the hand drops down and frees the board
 render()}
function clk(i){if(!myTurn()||G.over||!G.pend.length)return;const c=G.cells[i],t=G.pend[0];if(typeof t!='string'||!valid(t).includes(c))return;G.pend.shift();UNDO=null;place(G.ps[ME],c,t);adv()}
/* a card that hits a rival: you pick which rival */
function uiRival(i){if(!myTurn()||G.over)return;const it=G.pend[0];if(!it||typeof it=='string'||!it.rv||!G.ps[i]||i===ME)return;if(it.rv=='J'||it.rv=='N')return heistUI(i);G.pend.shift();UNDO=null;hitRival(G.ps[ME],it.rv,it.r,it.n,G.ps[i]);adv()}
/* Compost Heap: choose up to n cards from your hand to discard */
let CSEL=[];
function compostUI(){const p=G.ps[ME],it=G.pend[0];if(!it||!it.dc||!myTurn())return;CSEL=CSEL.filter(x=>p.hand.includes(x));
 if(it.ex){const need=Math.min(it.dc,p.hand.length),what=it.alt?`1 ${SYN[it.alt].n} card or ${need} cards`:`${need} card${need>1?'s':''}`;return modal(`<div class="drf"><h2>Discard ${what}</h2><p>${it.why?`${esc(it.why)} costs ${what} from your hand.`:''}${it.sci?` If one of them is ${SYN[it.sci].n}, you draw 1 card.`:''}</p><div class="pcg">${p.hand.map(id=>`<div class="pcw${CSEL.includes(id)?' sel':''}" onclick="cpTog(${id})">${cardHTML(CARDS[id],p,{})}</div>`).join('')}</div><button class="pri" ${discDone(p,it)?'':'disabled'} onclick="cpDo()">${it.alt?`Discard ${CSEL.length}`:`Discard ${CSEL.length} / ${need}`}</button></div>`)}
 modal(`<div class="drf"><h2>Compost up to ${it.dc} card${it.dc>1?'s':''}</h2><p>Each card you choose goes to the discard pile and gives you ${it.v} ${resIcon(it.r)}.</p><div class="pcg">${p.hand.map(id=>`<div class="pcw${CSEL.includes(id)?' sel':''}" onclick="cpTog(${id})">${cardHTML(CARDS[id],p,{})}</div>`).join('')}</div><button class="pri" onclick="cpDo()">Compost ${CSEL.length}${CSEL.length?` · +${CSEL.length*it.v}${resIcon(it.r)}`:''}</button></div>`)}
function cpTog(id){const it=G.pend[0];if(!it||!it.dc)return;if(CSEL.includes(id))CSEL=CSEL.filter(x=>x!==id);else if(CSEL.length<it.dc)CSEL.push(id);compostUI()}
function cpDo(){const p=G.ps[ME],it=G.pend[0];if(!it||!it.dc||!myTurn())return;if(it.ex&&!discDone(p,it))return;G.pend.shift();UNDO=null;compostDo(p,CSEL,it.r,it.v,it.sci);CSEL=[];closeModal();adv()}
/* at the start you see 10 cards and keep 5, each generation you see 5 and keep 3; the rest go to the discard pile */
let DSEL=[];
function draftUI(){const p=G.ps[ME];if(!p.draft||!p.draft.length)return;const need=Math.min(p.keep||3,p.draft.length);DSEL=DSEL.filter(x=>p.draft.includes(x));
 const txt=`${skipOk(p)?`Each card you leave gives you +${DRAFT_CR} ${resIcon('cr')} and goes to the discard pile.`:p.draft.length>need?'':'Click the cards to keep them.'}${myTurn()?'':' You can choose now: the cards join your hand when your turn starts.'}`.trim();
 modal(`<div class="drf"><h2>Choose ${need} card${need>1?'s':''} to keep</h2>${txt?`<p>${txt}</p>`:''}<div class="pcg">${p.draft.map(id=>`<div class="pcw${DSEL.includes(id)?' sel':''}" onclick="drTog(${id})">${cardHTML(CARDS[id],p,{})}${skipOk(p)&&!DSEL.includes(id)?`<span class="dcr" style="--c:${RCOL.cr}">+${DRAFT_CR}${resIcon('cr')}</span>`:''}</div>`).join('')}</div><button class="pri" ${DSEL.length==need||skipOk(p)&&DSEL.length<need?'':'disabled'} onclick="drKeep()">Keep ${DSEL.length} / ${need}${skipOk(p)&&DSEL.length<need?`<span class="dcb" style="--c:${RCOL.cr}"> · +${DRAFT_CR*(need-DSEL.length)}${resIcon('cr')}</span>`:''}</button></div>`)}
function drTog(id){const p=G.ps[ME];if(!p.draft)return;const need=Math.min(p.keep||3,p.draft.length);if(DSEL.includes(id))DSEL=DSEL.filter(x=>x!==id);else if(DSEL.length<need)DSEL.push(id);draftUI()}
/* choosing before your turn: the choice stays in this browser (PRE) and is applied when your turn starts, so two players never save the game at the same time */
let PRE=null;
const preNow=()=>!!(PRE&&G&&PRE.k===(G.code||'solo')&&PRE.gen===G.gen);
function autoKeep(){const p=G&&G.ps[ME];if(!PRE||!p||!myTurn()||!p.draft||!p.draft.length)return;const ids=PRE.ids,ok=preNow()&&(ids.length===Math.min(p.keep||3,p.draft.length)||skipOk(p)&&ids.length<Math.min(3,p.draft.length))&&ids.every(id=>p.draft.includes(id));PRE=null;if(!ok)return;
 keepDraft(p,ids);if(document.querySelector('#modal:not([hidden]) .drf'))closeModal();deckAnim(ids.length)}
function drKeep(){const p=G.ps[ME];if(!p.draft)return;const need=Math.min(p.keep||3,p.draft.length);if(DSEL.length>need||DSEL.length<need&&!skipOk(p))return;
 if(!myTurn()){PRE={k:G.code||'solo',gen:G.gen,ids:[...DSEL]};DSEL=[];closeModal();return}const k=DSEL.length;keepDraft(p,DSEL);DSEL=[];closeModal();deckAnim(k);render()}
function uiPlay(i,el,ok){if(TABLET&&!ok)return cardLook(i,el);if(busy())return;const p=G.ps[ME],cd=CARDS[p.hand[i]];if(!canPlay(p,cd))return sfx('err');
 if(cost(p,cd)>0&&payWays(p,cd).some(w=>p.res[w.r]>0)){PAY={i,el,plan:payPlan(p,cd).u};return payUI()} // you can pay with Salvage / Rare minerals: confirm how
 UNDO=null;if(el)playAnim(el);play(p,i);adv()}
/* payment window: shows what the card costs and lets you change how many Salvage / Rare minerals (or Seeds) to use; Credits pay the rest */
let PAY=null;
function payUI(){const p=G.ps[ME],cd=CARDS[p.hand[PAY.i]],{u,cr}=payPlan(p,cd,PAY.plan),ok=p.res.cr>=cr,dl=discList(p,cd);PAY.plan=u;
 modal(`<div class="pay"><h2>Pay for ${esc(cd.n)}</h2><div class="pcw">${cardHTML(cd,p)}</div>
 <div class="pyp"><div><span>Card price</span><b>${cd.c}</b></div>${dl.map(x=>`<div class="dsc"><span>Discount<small>${esc(x.n||'')}</small></span><b>−${x.v}</b></div>`).join('')}<div class="tot"><span>Total price</span><b>${cost(p,cd)}</b></div></div><div class="pyl">
 ${payWays(p,cd).map(({r,v})=>`<div class="pyr" style="--c:${RCOL[r]}">${resIcon(r)}<span>${R[r]}<small>pays ${v} each · you have ${p.res[r]}</small></span><button ${u[r]>0?'':'disabled'} onclick="payStep('${r}',-1)" aria-label="Use one less">−</button><b>${u[r]}</b><button ${u[r]<p.res[r]&&cr>0?'':'disabled'} onclick="payStep('${r}',1)" aria-label="Use one more">+</button></div>`).join('')}
 <div class="pyr" style="--c:${RCOL.cr}">${resIcon('cr')}<span>Credits<small>you have ${p.res.cr}</small></span><b class="${ok?'':'bad'}">${cr}</b></div></div>
 <div class="pyb"><button onclick="PAY=null;closeModal()">Cancel</button><button class="pri" ${ok?'':'disabled'} onclick="payGo()">Pay and play</button></div></div>`);dismiss()}
function payStep(r,d){if(!PAY)return;PAY.plan={...PAY.plan,[r]:(PAY.plan[r]||0)+d};payUI()}
function payGo(){if(!PAY)return;const{i,el,plan}=PAY,p=G.ps[ME];PAY=null;closeModal();if(busy()||!canPlay(p,CARDS[p.hand[i]])||!pay(p,CARDS[p.hand[i]],0,plan))return sfx('err');
 UNDO=null;if(el&&el.isConnected)playAnim(el);play(p,i,plan);adv()}
/* a played card lifts to the middle of the screen and fades out */
function playAnim(el){const card=el.querySelector('.pc');if(!card||matchMedia('(prefers-reduced-motion: reduce)').matches)return;const r=card.getBoundingClientRect(),c=card.cloneNode(true);
 c.style.cssText+=`;position:fixed;left:${r.left}px;top:${r.top}px;width:${r.width}px;height:${r.height}px;margin:0;z-index:60;pointer-events:none;--r:0deg;--y:0px`;document.body.append(c);
 const dx=innerWidth/2-r.left-r.width/2,dy=innerHeight*.42-r.top-r.height/2;
 c.animate([{transform:'translate(0,0) scale(1)',opacity:1},{transform:`translate(${dx}px,${dy}px) scale(1.25)`,opacity:1,offset:.55},{transform:`translate(${dx}px,${dy-30}px) scale(1.3)`,opacity:0}],{duration:900,easing:'cubic-bezier(.3,.7,.3,1)'}).onfinish=()=>c.remove()}
/* another player's played card: the screen dims and the card shows big in the middle for REVEAL_MS, one card at a time */
const REVEAL_MS=1500; // how long each card stays on screen (also drives the CSS animation)
let SEEN={k:null,s:0},RQ=[],RBUSY=false; // SEEN = last play already handled, RQ = cards waiting to be shown
function oppPlays(){if(!G||!G.ps.length)return;const k=G.code||'solo',mx=G.pseq||0;
 if(SEEN.k!==k||mx<SEEN.s){SEEN={k,s:mx};return} // a new or just-joined game: don't replay older cards
 for(const e of G.pl||[])if(e.s>SEEN.s&&e.p!==ME)RQ.push(e);SEEN.s=mx;nextReveal()}
function nextReveal(){if(RBUSY||!RQ.length)return;const e=RQ.shift();if(e.k)return animShow(e);const p=G&&G.ps[e.p],cd=CARDS[e.id];if(!p||!cd)return nextReveal();RBUSY=true;
 const el=document.createElement('div');el.className='orv'+(matchMedia('(prefers-reduced-motion: reduce)').matches?' still':'');
 el.style.cssText=`--c:${PC[p.i]};--ms:${REVEAL_MS}ms`;el.innerHTML=`<div class="orb"><b>${lname(p)}</b> played</div><div class="pcw">${cardHTML(cd,p)}</div>`;document.body.append(el);
 setTimeout(()=>{el.remove();RBUSY=false;nextReveal()},REVEAL_MS)}
/* right click on your hand: sort by cost → type → time in hand */
/* ---------- ANIMATIONS: Field Laboratory checks / crosses, Night Market Heist and Bureaucratic Audit ---------- */
let ASEEN={k:null,s:0};
const ANIM_MS=1800,STEAL_MS=3200;
const CHECK='<svg class="amk ok" viewBox="0 0 100 100" aria-hidden="true"><path d="M20 54 L42 75 L82 28"/></svg>',CROSS='<svg class="amk no" viewBox="0 0 100 100" aria-hidden="true"><path d="M24 24 L76 76 M76 24 L24 76"/></svg>';
const backs=n=>Array.from({length:n},(_,i)=>`<div class="hbk" style="--i:${i}"><div class="cb">${CBACK}</div></div>`).join('');
/* new animation events from the shared game state go into the same queue as the card reveals, so nothing overlaps */
function animPlays(){if(!G||!G.ps.length)return;const k=G.code||'solo',mx=G.aseq||0;
 if(ASEEN.k!==k||mx<ASEEN.s){ASEEN={k,s:mx};return}
 for(const e of G.anim||[])if(e.s>ASEEN.s&&(e.k=='F'||e.t===ME))RQ.push(e);ASEEN.s=mx;nextReveal()}
function animShow(e){const p=G&&G.ps[e.p];if(!p)return nextReveal();RBUSY=true;const still=matchMedia('(prefers-reduced-motion: reduce)').matches;
 const el=document.createElement('div');el.className='orv anx'+(still?' still':'');let ms=ANIM_MS;
 if(e.k=='F'){const mine=e.p===ME,cd=CARDS[e.id];el.style.cssText=`--c:${PC[p.i]};--ms:${ms}ms`;
  el.innerHTML=`<div class="orb"><b>${lname(p)}</b> · ${esc(e.src!=null&&CARDS[e.src]?CARDS[e.src].n:'Research')}</div><div class="amc">${mine?`<div class="pcw">${cardHTML(cd,p)}</div>`:`<div class="hbk solo"><div class="cb">${CBACK}</div></div>`}${e.ok?CHECK:CROSS}${e.ok?'':`<span class="amg">+${e.g.slice(2)} ${resIcon(e.g.slice(0,2))}</span>`}</div>`}
 else{ms=STEAL_MS;const me=G.ps[ME];el.style.cssText=`--c:${PC[p.i]};--ms:${ms}ms`;
  el.innerHTML=`<div class="orb"><b>${lname(p)}</b> ${e.k=='J'?'is stealing a card from you!':'makes you discard a card!'}</div><div class="hrow vic" style="--n:${e.n}">${backs(e.n)}</div>`;
  if(!still)setTimeout(()=>{const b=el.querySelectorAll('.hbk');shuffleBacks(b);setTimeout(()=>{const pick=b[Math.floor(Math.random()*b.length)];if(pick){pick.classList.add('took');pick.innerHTML=`<div class="pcw">${cardHTML(CARDS[e.id],me||p)}</div>`}},1000)},250)}
 document.body.append(el);setTimeout(()=>{el.remove();RBUSY=false;nextReveal()},ms)}
/* the card backs swap places a few times */
function shuffleBacks(b){const n=b.length;if(n<2)return;for(let r=0;r<3;r++)setTimeout(()=>{const o=[...Array(n).keys()].sort(()=>Math.random()-.5);b.forEach((x,i)=>x.style.setProperty('--to',o[i]-i))},r*280)}
/* Night Market Heist / Bureaucratic Audit: the rival's hand face down, shuffled, you pick one */
let HEIST=null;
function heistUI(ti){if(HEIST)return;const p=G.ps[ME],t=G.ps[ti],it=G.pend[0];if(!it||!t)return;
 if(!t.hand.length){G.pend.shift();UNDO=null;log(`${lname(t)} had no cards to ${it.rv=='J'?'steal':'lose'}`);adv();return}
 HEIST={ti,a:it.rv,done:false};
 modal(`<div class="drf hst" style="--c:${PC[t.i]}"><h2>${it.rv=='J'?'Steal a card from':'Make them discard:'} ${esc(pname(t))}</h2><p>Shuffling their hand…</p><div class="hrow" style="--n:${t.hand.length}">${backs(t.hand.length)}</div></div>`);
 const b=document.querySelectorAll('#modal .hbk'),still=matchMedia('(prefers-reduced-motion: reduce)').matches;
 const ready=()=>{if(!HEIST)return;const h=document.querySelector('#modal .hst p');if(h)h.textContent='Pick a card';document.querySelectorAll('#modal .hbk').forEach(x=>{x.classList.add('pk');x.onclick=()=>heistPick(x)})};
 if(still)ready();else{shuffleBacks(b);setTimeout(ready,950)}}
function heistPick(el){if(!HEIST||HEIST.done)return;const p=G.ps[ME],t=G.ps[HEIST.ti],it=G.pend[0];if(!it||!t)return;HEIST.done=true;
 G.pend.shift();UNDO=null;const id=handHit(p,HEIST.a,t,Math.floor(Math.random()*t.hand.length)); // the backs were shuffled, so the pick is random
 document.querySelectorAll('#modal .hbk').forEach(x=>{x.onclick=null;x.classList.remove('pk')});
 if(id!=null){el.classList.add('took');el.innerHTML=`<div class="pcw">${cardHTML(CARDS[id],p)}</div>`}
 const h=document.querySelector('#modal .hst p');if(h)h.textContent=HEIST.a=='J'?'Into your hand':'Discarded';
 const a=HEIST.a;setTimeout(()=>{HEIST=null;closeModal();if(a=='J')deckAnim(1);adv()},1500)}
const HSORTS=['time in hand','cost','type','custom']; // 'custom' = the order you dragged your hand into
/* YOUR LAYOUT: which of your 4 Active decks each card is in (top card first) and your custom hand order.
   Saved only in this browser (localStorage), never in the shared game G, so other players never see it. */
let LAY=null; // {k: storage key, d: [[card ids] ×4 decks], h: [card ids in your hand order]}
const layKey=()=>`ss_layout_${G.code||'solo'}_${ME}`;
function laySave(){try{localStorage[LAY.k]=JSON.stringify(LAY)}catch(e){}}
function layoutFix(p){const k=layKey(); // keeps the saved layout in step with the real game
 if(!LAY||LAY.k!==k){LAY=null;try{LAY=JSON.parse(localStorage[k]||'null')}catch(e){}
  if(!LAY||!Array.isArray(LAY.d)||LAY.d.length!==4)LAY={d:[[],[],[],[]],h:[]};if(!Array.isArray(LAY.h))LAY.h=[];LAY.k=k}
 const acts=p.tab.filter(id=>CARDS[id].y=='A'),was=JSON.stringify(LAY);
 LAY.d=LAY.d.map(d=>d.filter(id=>acts.includes(id))); // cards no longer yours are dropped
 acts.forEach(id=>{if(!LAY.d.some(d=>d.includes(id)))LAY.d[0].unshift(id)}); // a newly played Active card goes on top of deck 1
 LAY.h=LAY.h.filter(id=>p.hand.includes(id));p.hand.forEach(id=>{if(!LAY.h.includes(id))LAY.h.push(id)}); // new hand cards go last
 if(JSON.stringify(LAY)!==was)laySave()}
function handOrder(p){const ix=p.hand.map((_,i)=>i),ty={B:0,A:1,E:2};
 if(HSORT==3&&LAY)return LAY.h.map(id=>p.hand.indexOf(id)).filter(i=>i>=0);
 if(HSORT==1)ix.sort((a,b)=>CARDS[p.hand[a]].c-CARDS[p.hand[b]].c||a-b);else if(HSORT==2)ix.sort((a,b)=>ty[CARDS[p.hand[a]].y]-ty[CARDS[p.hand[b]].y]||CARDS[p.hand[a]].c-CARDS[p.hand[b]].c||a-b);return ix}
function cycleSort(e){e.preventDefault();HSORT=(HSORT+1)%4;renderUI();const h=$('#hand .hh');if(h)h.textContent=`Sorted by ${HSORTS[HSORT]} · ${SORTHINT}`}
/* TABLET: a tap opens the card big with a button, so a touch never plays a card or uses an action by accident. On a computer a click still plays it at once */
let LOOK=null;
function cardLook(i,el){const p=G.ps[ME],id=p.hand[i],cd=CARDS[id];if(!cd)return;LOOK={id,el};const ok=!busy()&&canPlay(p,cd);
 modal(`<div class="look"><div class="pcw">${cardHTML(cd,p)}</div><div class="lkb"><button onclick="LOOK=null;closeModal()">Close</button><button class="pri" ${ok?'':'disabled'} onclick="lookPlay()">${ok?'Play card':'Can\'t play now'}</button></div></div>`);dismiss()}
function lookPlay(){if(!LOOK)return;const{id,el}=LOOK,i=G.ps[ME].hand.indexOf(id);LOOK=null;closeModal();if(i>=0)uiPlay(i,el&&el.isConnected?el:null,1)}
function actLook(id){const p=G.ps[ME],cd=CARDS[id];if(!cd)return;const ok=!!aparse(id)&&!p.used.includes(id)&&!busy()&&canAct(p,id);
 modal(`<div class="look"><div class="pcw">${cardHTML(cd,p,{used:p.used.includes(id),tok:p.tok[id]})}</div><div class="lkb"><button onclick="closeModal()">Close</button><button class="pri" ${ok?'':'disabled'} onclick="closeModal();uiAct(${id},1)">${ok?'Use action':'Can\'t use now'}</button></div></div>`);dismiss()}
function uiAct(id,ok){if(TABLET&&!ok)return actLook(id);if(busy())return;UNDO=null;act(G.ps[ME],id);render()}
function std(k){if(busy())return;const p=G.ps[ME];if(STD[k].ok(p)){const snap=ser();STD[k].go(p);UNDO=G.pend.length?snap:null;adv()}else sfx('err')}
/* Undo a standard project until its tile is placed */
function undo(){if(!UNDO||!myTurn())return;G=hydrate(UNDO);UNDO=null;G.cells.forEach(drawCell);render()}
/* turn order rotates: generation 1 starts with player 0 (you), generation 2 with the next player, and so on */
const order=()=>{const n=G.ps.length,s=(G.gen-1)%n;return G.ps.map((_,i)=>G.ps[(s+i)%n])};
const pname=p=>p.bot?p.c.n.split(' ')[0]:p.name||myName();
/* name shown in "The returning world": the player's in-game name, same as on the player panels */
const lname=p=>p.bot?(p.name?esc(p.name)+' (bot)':'Bot '+p.i):esc(p.name||myName());
function income(){for(const p of G.ps){const r=p.res;if(!p.tab.some(id=>CARDS[id].f.includes('Hfc'))){r.bc+=r.fc*(p.c.fcbc||1);r.fc=0} // Battery Bank (Hfc) keeps your Fusion Cells
  r.cr+=p.tr+p.pr.cr;for(const k of['sa','re','se','fc','bc'])r[k]=Math.max(0,r[k]+p.pr[k]);
  for(const id of p.tab)for(const t of CARDS[id].f){const m=t.match(/^I(\w)(\d+)(\w\w)$/);if(m)r[m[3]]+=Math.min(+m[2],G.cells.filter(c=>c.t==m[1]).length)} // Iw4fc: +1 per Wetland on the board, max 4
  p.used=[];
  p.draft=[];for(let i=0;i<(p.c.see||5);i++){const c=deal(p);if(c!=null)p.draft.push(c)}p.keep=3;if(p.bot)botDraft(p)}
 G.gen++;log(`Generation ${G.gen} begins`);sfx('gen')}
/* pass the turn to the next player; after the last one, income arrives and a new generation starts. Returns false when the game ends.
   The game only ends here, after the last player of a generation: full tracks or generation 15 let that generation finish first */
function nextSeat(){G.ti++;
 if(G.ti>=G.ps.length){income();if(over()||G.gen>15){G.cur=null;render();fin();return false}G.ti=0;log(`${lname(order()[0])} starts generation ${G.gen}`)}
 G.cur=order()[G.ti].i;return true}
/* holding the seal ends your turn */
async function nextGen(){if(busy())return;if(!nextSeat())return;render();await runBots()}
/* bots are played by the host's browser (in solo: yours) */
async function runBots(){if(RUNNING||!G||G.over||G.phase!=='play'||(NET&&runnerSeat()!==ME))return;const g=G;RUNNING=true;
 try{while(G===g&&!G.over&&G.ps[G.cur].bot){render();await botTurn(G.ps[G.cur]);if(G!==g)return;if(!nextSeat())return;render()}}finally{RUNNING=false}}
function fin(){G.over=true;const r=[...G.ps].sort((a,b)=>score(b)-score(a));share();sfx('end');
 modal(`<div class="pickp"><h2>${r[0].i===ME?'The spring is yours':r[0].bot?'The world greens without you':esc(r[0].name)+' takes the spring'}</h2><p>CO₂ ${G.t.co} · Soil ${G.t.so}% · Wetlands ${G.t.we}/9</p><ol class="rank">${r.map(p=>`<li style="--c:${PC[p.i]}">${mono(p.c)}<b>${p.c.n}</b>${p.bot?'':`<small>${esc(p.name||myName())}</small>`}<span class="vp"><b>${score(p)}</b> VP</span></li>`).join('')}</ol><button class="pri" onclick="lobby()">Back to lobby</button></div>`)}

/* ---------- LOBBY (local demo: lobbies are stored in this browser) ---------- */
const esc=s=>String(s).replace(/[&<>"']/g,m=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[m])),myName=()=>NAME.trim()||'You';
function setName(v){NAME=v.slice(0,16);try{localStorage.ss_name=NAME}catch(e){}}
/* NAME LOCK: you must lock in a name before hosting or joining a lobby. A name saved from an earlier visit starts locked. */
let NAMELOCK=!!NAME.trim();
function nameUI(warn){const i=$('#pname'),b=$('#nlb'),h=$('#nhint');if(!i)return;i.disabled=NAMELOCK;b.textContent=NAMELOCK?'Change':'Lock in';b.classList.toggle('pri',!NAMELOCK);
 h.className='nhint'+(NAMELOCK?' ok':warn?' warn':'');
 h.innerHTML=NAMELOCK?`✓ Playing as <b>${esc(NAME.trim())}</b>`:warn||'Type your name and press <b>Lock in</b> to host or join a lobby.'}
function lockName(){if(NAMELOCK){if(NET){nameUI();$('#nhint').innerHTML='Leave the lobby to change your name.';return}NAMELOCK=false;nameUI();$('#pname').focus();return}
 const v=$('#pname').value.trim();if(!v){nameUI('Type a name first, then press <b>Lock in</b>.');$('#pname').focus();return}
 setName(v);$('#pname').value=NAME;NAMELOCK=true;nameUI()}
function needName(){if(NAMELOCK)return true;nameUI('Lock in your name first, then host or join.');$('#pname').focus();return false}
function setNb(n){NB=n;document.querySelectorAll('#nbseg button').forEach(b=>b.classList.toggle('on',+b.dataset.n==n))}
const BRAND=`${LOGO.replace('width="40" height="40"','width="56" height="56"')}<div><h1>Second Spring</h1><small>The returning world</small></div>`;
/* TABLET: "turn your tablet sideways" icon in the lobby. It is highlighted and moves when the tablet is held upright (see style.css) */
const ROTATE_HINT=`<div class="rot"><svg viewBox="0 0 48 48" width="40" height="40" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="12" y="9" width="18" height="30" rx="3"/><path d="M19 34h4"/><path d="M35 12a16 16 0 0 1 5 17"/><path d="M40 29l-5.5-2.5M40 29l2-5.5"/></svg><span>Turn your tablet sideways for the best view</span></div>`;
function lobby(){netStop();G=null;BOARD=null;document.body.className='lobby';closeModal();$('#set').hidden=true;$('#lob').hidden=false;
 $('#lob').innerHTML=`<div class="lobw">${PUBPANEL}<div class="lobp panel"><div class="brand"><img class="blogo" src="ui/logo.png" alt="Second Spring" width="250" style="width:250px;max-width:70%;height:auto;display:block;margin:0 auto" onerror="this.parentNode.innerHTML=BRAND"></div>${TABLET?ROTATE_HINT:''}
 <div class="rowl"><span>Your name</span><div class="nlk"><input class="nin" id="pname" maxlength="16" placeholder="Player" aria-label="Your name" value="${esc(NAME)}" oninput="setName(this.value)" onkeydown="if(event.key=='Enter')lockName()"><button id="nlb" onclick="lockName()">Lock in</button></div></div><p id="nhint" class="nhint"></p>
 <div class="rowl"><span>Rival bots</span><div class="segb" id="nbseg">${[1,2,3].map(n=>`<button data-n="${n}" onclick="setNb(${n})">${n}</button>`).join('')}</div></div>
 <div class="modes"><section><h2>Solo</h2><p>Restore the world on your own against bot corporations.</p><button class="pri" onclick="start(NB,'SOLO')">Play solo</button></section>
 <section><h2>Lobby</h2><p>Host a lobby and share its code, or join one.</p><div class="segb pubseg" id="pubseg"><button data-p="1" onclick="setPub(true)">Public</button><button data-p="0" onclick="setPub(false)">Private</button></div><button onclick="mkRoom()">Host a lobby</button><div class="join"><input id="jc" maxlength="200" placeholder="CODE OR LINK" aria-label="Lobby code or link" onkeydown="if(event.key=='Enter')joinRoom()"><button onclick="joinRoom()">Join</button></div><div id="lm"></div></section></div></div></div>`;setNb(NB);setPub(PUB);nameUI();roomUrl('');PUBK='';pubDraw();pubPoll()}
/* ---------- ONLINE LOBBIES (needs server.py) ---------- */
const api=async(path,body)=>{const r=await fetch('api/'+path,body?{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)}:{cache:'no-store'});
 const j=await r.json().catch(()=>({}));if(!r.ok)throw Object.assign(new Error(j.error||'Server error'),{status:r.status});return j};
const NOSRV='Online lobbies need the game server. Start it with <b>py server.py</b> in the game folder and open the game from it. Solo works anywhere.';
async function mkRoom(){au();if(NET||JOINING||!needName())return;JOINING=true;try{netStart(await api('room',{name:myName(),bots:NB,cid:CID,public:PUB}))}catch(e){$('#lm').innerHTML=`<small>${e.status?esc(e.message):NOSRV}</small>`}finally{JOINING=false}}
/* the Join box takes a code (ABCDE) or a whole link (https://…/ABCDE): the code is the last part of the address */
const codeOf=v=>{v=String(v).trim().split(/[?#]/)[0].replace(/\/+$/,'');return(v.split('/').pop()||'').toUpperCase()};
async function joinRoom(code){au();const c=codeOf(code||($('#jc')&&$('#jc').value)||'');if(!c||JOINING||(NET&&NET.code===c)||!needName())return;JOINING=true;const old=NET;
 try{const r=await api('join',{code:c,name:myName(),cid:CID});if(old&&old.code!==c)leaveQuiet(old);netStart(r)}catch(e){lobbyMsg(e.status?esc(e.message):NOSRV)}finally{JOINING=false}}
/* a message under the Join box, or under the chat while you sit in a lobby */
function lobbyMsg(h){if($('#lm'))$('#lm').innerHTML=`<small>${h}</small>`;else if($('#cher'))$('#cher').innerHTML=h}
/* CID = this browser tab's id, so pressing Join twice can never take two seats */
const CID=(()=>{try{return sessionStorage.ss_cid||(sessionStorage.ss_cid=Math.random().toString(36).slice(2)+Date.now().toString(36))}catch(e){return Math.random().toString(36).slice(2)}})();let JOINING=false;
/* ROOM LINKS: the lobby code is shown in the address (…/ABCDE). Your seat ticket (token) is saved in this browser:
   sessionStorage = this tab only (so 2 test tabs keep their own seats), localStorage = also after the tab is closed.
   Reloading the page or opening the link again puts you back in your seat. */
const CODE_RE=/^[A-HJ-NP-Z2-9]{5}$/;
const urlCode=()=>{let c='';try{c=decodeURIComponent(location.pathname.split('/').pop()||'').toUpperCase()}catch(e){}return CODE_RE.test(c)?c:''};
function roomUrl(code){try{if(code!==urlCode())history.replaceState(null,'',code||'./')}catch(e){}}
function seatSave(r){const v=JSON.stringify({token:r.token,seat:r.seat});try{sessionStorage['ss_room_'+r.code]=v;localStorage['ss_room_'+r.code]=v}catch(e){}}
function seatLoad(c){try{return JSON.parse(sessionStorage['ss_room_'+c]||localStorage['ss_room_'+c]||'null')}catch(e){return null}}
function seatForget(c){try{delete sessionStorage['ss_room_'+c];delete localStorage['ss_room_'+c]}catch(e){}}
async function rejoin(c){if(!c)return;const s=seatLoad(c);
 if(!s||!s.token){try{await api(`room?code=${c}&token=`)}catch(e){if(e.status===404)return} // ask the server first: 404 = that lobby is gone, so just show the homepage (lobby() already changed the address to /). 403 = it exists, you're just not in it yet
  $('#jc').value=c;$('#lm').innerHTML=`<small>${NAMELOCK?'Press <b>Join</b> to enter lobby '+c+'.':'Lock in your name, then press <b>Join</b> to enter lobby '+c+'.'}</small>`;return} // someone shared the link: the code is filled in
 JOINING=true;$('#lm').innerHTML='<small>Rejoining…</small>';
 try{const r=await api(`room?code=${c}&token=${encodeURIComponent(s.token)}&v=999999999`); // a huge v = "don't send the game yet", the normal poll fetches it
  netStart({code:c,token:s.token,seat:r.seat??s.seat,players:r.players,bots:r.bots,public:r.public});if(r.status!=='open')$('#lm').innerHTML='<small>Rejoining the game…</small>'}
 catch(e){if(e.status===404){seatForget(c);$('#lm').innerHTML=''}else if(e.status===403){seatForget(c);$('#lm').innerHTML='<small>That lobby has closed.</small>'}else $('#lm').innerHTML=`<small>${NOSRV}</small>`}
 finally{JOINING=false}}
function netStart(r){netStop();seatSave(r);roomUrl(r.code);NET={code:r.code,token:r.token,seat:r.seat,v:0,status:'open',players:r.players||[],bots:r.bots||0,pub:!!r.public,chat:[],cid:0,q:Promise.resolve(),busy:0,last:'',timer:0};ME=r.seat;lobbyRoom();NET.timer=setTimeout(poll,600)}
function netStop(){if(NET)clearTimeout(NET.timer);NET=null;ME=0}
/* Leave lobby: tell the server (so your seat opens up and the public list is right), forget the seat ticket, back to the menu */
function leaveQuiet(n){api('leave',{code:n.code,token:n.token}).catch(()=>{});seatForget(n.code)}
function netLeave(){if(NET)leaveQuiet(NET);netStop();lobby()}
/* ---------- LOBBY ROOM: seats around a little board + lobby chat ----------
   The panel is built once (so text you are typing in the chat is never wiped), then only its parts are updated on every poll. */
const CROWN=(px,lab)=>`<svg width="${px}" height="${px}" viewBox="0 0 24 24" ${lab?'role="img" aria-label="Host"':'aria-hidden="true"'} fill="#e3c75f"><path d="M4 9l3 3 2-6 3 6 3-6 2 6 3-3-1 9H5z"/><path d="M5 19h14v2H5z"/></svg>`;
const VINE=c=>`<svg class="vine ${c}" viewBox="0 0 120 60" aria-hidden="true" fill="none"><path d="M2 58C22 42 44 20 118 4" stroke="#8a9478" stroke-width="2.2" stroke-linecap="round"/><path d="M30 40c-3-10 5-17 14-15-2 9-6 14-14 15z" fill="#8a9478"/><path d="M58 24c-1-10 8-15 16-12-3 8-8 12-16 12z" fill="#e3c75f"/><path d="M88 13c1-8 10-11 16-7-4 6-9 8-16 7z" fill="#8a9478"/><path d="M44 31c9 1 13 9 10 15-7-2-11-8-10-15z" fill="#e3c75f"/><path d="M74 18c8 0 12 7 10 12-7-1-10-6-10-12z" fill="#4c8a62"/></svg>`;
const SENDI='<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 12l16-8-6 16-2-7z"/></svg>';
/* the little board in the middle of the table: 7 hexes as [left, top, colour] */
const TBL_HEX=[[125,137,'#4c8a62'],[171,137,'#8a9478'],[102,175,'#8a5a44'],[148,175,'#8fc07a'],[194,175,'#c3b59d'],[125,213,'#a99280'],[171,213,'#4c8a62']];
function lobbyRoom(){if(!NET||NET.status!=='open'||$('#lob').hidden)return;
 let r=$('#room');
 if(!r||r.dataset.code!==NET.code){const d=document.createElement('div');d.className='lobr panel';d.id='room';d.dataset.code=NET.code;
  d.innerHTML=`${VINE('v1')}${VINE('v2')}<div class="rhd"><div><h2 id="rtitle"></h2><p id="rsub"></p></div><div class="code"><span>${NET.code}</span><button onclick="navigator.clipboard&&navigator.clipboard.writeText(new URL('${NET.code}',location.href).href)">Copy link</button><em class="rtag" id="rtag"></em></div></div>
  <div class="rbody"><div class="rtab"><div class="tbl" id="rseats"></div><div class="rbtns" id="rbtns"></div></div>
  <div class="chat"><div class="chh"><h3>Lobby chat</h3><span id="chn"></span></div><div class="chw" id="chm" aria-live="polite"></div>
  <div class="chi"><input id="chin" maxlength="200" placeholder="Message the lobby…" aria-label="Message the lobby" onkeydown="if(event.key=='Enter')chatSend()"><button class="pri" onclick="chatSend()" aria-label="Send message">${SENDI}</button></div><small id="cher"></small></div></div>`;
  const old=r||$('#lob .lobp');if(old)old.replaceWith(d);else $('#lob .lobw').append(d);r=d;NET.drawn=-1}
 const host=NET.seat===0,n=NET.players.length,nb=Math.min(NET.bots,4-n);
 $('#rtitle').textContent=`${NET.players[0]||'Host'}'s lobby`;
 $('#rsub').textContent=host?'Start the game when everyone has a seat.':'Take a seat at the board. Waiting for the host to start…';
 $('#rtag').textContent=NET.pub?'Public':'Private';
 $('#rseats').innerHTML=`<div class="tglow"></div>${TBL_HEX.map(([x,y,c])=>`<div class="mhx" style="left:${x}px;top:${y}px;background:${c}"></div>`).join('')}`+[0,1,2,3].map(i=>{
  if(i>=n)return`<div class="seat open s${i}"><span class="oring"></span><b>Open seat</b><small>${i<n+nb?'Bot if empty':'Waiting for a player'}</small></div>`;
  const sub=[i===0?'Host':'',i===NET.seat?'You':''].filter(Boolean).join(' · ')||'Player';
  return`<div class="seat s${i}${i===0?' host':''}" style="--c:${PC[i]}">${i===0?`<span class="crown">${CROWN(16,1)}</span>`:''}${symHTML(i,20)}<b>${esc(NET.players[i])}</b><small>${sub}</small></div>`}).join('');
 $('#rbtns').innerHTML=`${host?'<button class="pri" onclick="hostStart()">Start game</button>':''}<button onclick="netLeave()">Leave lobby</button>`;
 $('#chn').textContent=`${n} player${n>1?'s':''}`;
 if(NET.drawn!==NET.cid)chatDraw();pubDraw()}
/* chat: the server sends only messages newer than the newest one we have (NET.cid). esc() makes sure a message is shown as text, never as HTML */
function chatDraw(){const el=$('#chm');if(!el||!NET)return;const end=el.scrollHeight-el.scrollTop-el.clientHeight<40;NET.drawn=NET.cid;
 const tm=s=>{try{return new Date(s*1000).toLocaleTimeString([],{hour:'2-digit',minute:'2-digit'})}catch(e){return''}};
 el.innerHTML=NET.chat.map(m=>m.n==null?`<p class="sys">${esc(m.t)}</p>`:`<div class="msg"><div class="who">${symHTML(Math.min(3,m.s|0),12)}<b>${esc(m.n)}</b><time>${tm(m.ts)}</time></div><p>${esc(m.t)}</p></div>`).join('');
 if(end)el.scrollTop=el.scrollHeight}
async function chatSend(){const i=$('#chin');if(!i||!NET)return;const t=i.value.trim();if(!t)return;i.value='';$('#cher').innerHTML='';
 try{await api('chat',{code:NET.code,token:NET.token,text:t})}catch(e){if(!i.value)i.value=t;$('#cher').innerHTML=e.status?esc(e.message):NOSRV}}
/* ---------- PUBLIC LOBBIES: the list on the left. It asks the server every 4 seconds while the lobby screen is open ---------- */
let PUB=true,PUBL=[],PUBK='',PUBT=0;
function setPub(v){PUB=!!v;document.querySelectorAll('#pubseg button').forEach(b=>b.classList.toggle('on',(b.dataset.p==='1')===PUB))}
const PUBPANEL=`<div class="lobl panel">${VINE('v0')}<div class="pubh"><div><h2>Public lobbies</h2><small id="pubn"></small></div><button class="rf" onclick="pubPoll()" aria-label="Refresh list"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M20 12a8 8 0 1 1-2.3-5.6"/><path d="M20 4v5h-5"/></svg></button></div><div class="publ" id="publ"></div></div>`;
async function pubPoll(){clearTimeout(PUBT);if($('#lob').hidden||!$('#publ'))return;
 try{PUBL=(await api('lobbies')).lobbies||[]}catch(e){PUBL=null}
 pubDraw();if(!$('#lob').hidden)PUBT=setTimeout(pubPoll,4000)}
function pubDraw(){const el=$('#publ');if(!el)return;const k=JSON.stringify([PUBL,NET&&NET.code]);if(k===PUBK)return;PUBK=k;
 $('#pubn').textContent=PUBL?`${PUBL.length} open`:'';
 if(!PUBL){el.innerHTML='<p class="pube">Public lobbies need the game server.</p>';return}
 if(!PUBL.length){el.innerHTML='<p class="pube">No public lobbies right now. Host one and it shows up here.</p>';return}
 el.innerHTML=PUBL.filter(l=>CODE_RE.test(l.code)).map(l=>{const here=NET&&NET.code===l.code,nb=Math.min(l.bots,4-l.players);
  return`<div class="pubr${here?' here':''}"><div class="pubn"><b>${CROWN(16)}<span>${esc(l.host)}</span></b><small>Host · ${nb?`+${nb} bot${nb>1?'s':''}`:'No bots'}</small></div>
  <div class="pubc"><b>${l.players}/4</b><span class="balls" aria-label="${l.players} of 4 seats taken by players">${[0,1,2,3].map(i=>`<i class="${i<l.players?'on':''}"></i>`).join('')}</span></div>
  ${here?'':l.players>=4?'<button disabled>Full</button>':`<button class="pri" onclick="joinRoom('${l.code}')">Join</button>`}</div>`}).join('')}
function hostStart(){if(!NET||NET.seat!==0||NET.status!=='open')return;clearTimeout(NET.timer);
 start(Math.min(NET.bots,4-NET.players.length),NET.code,NET.players);NET.status='playing';const s=ser();NET.last=s;NET.busy++;
 NET.q=NET.q.then(async()=>{try{NET.v=(await api('start',{code:NET.code,token:NET.token,state:s})).v}catch(e){}finally{if(NET){NET.busy--;NET.timer=setTimeout(poll,900)}}})}
/* the game is saved to the server as text after every move; only the player whose turn it is (or the host, for bots) writes */
const ser=()=>JSON.stringify({...G,map:undefined,cells:G.cells.map(({dk,...c})=>c),ps:G.ps.map(p=>{if(!p)return null;const{c,...r}=p;return r})});
function hydrate(t){const o=JSON.parse(t),old=G&&G.code===o.code?G.cells:null;o.map={};
 o.cells.forEach(c=>{o.map[c.q+','+c.r]=c;if(old&&old[c.id])c.dk=old[c.id].dk});o.ps=o.ps.map(p=>p?Object.assign(p,{c:CORPS[p.ci]}):p);return o}
function share(){if(!NET||NET.status!=='playing'||NET.applying||!G)return;const s=ser();if(s===NET.last)return;NET.last=s;LASTMOVE=Date.now();NET.busy++;const n=NET;
 n.q=n.q.then(async()=>{try{n.v=(await api('state',{code:n.code,token:n.token,base:n.v,state:s})).v}catch(e){if(e.status===409)n.v=0}finally{n.busy--}})}
async function poll(){const n=NET;if(!n)return;
 try{const r=await api(`room?code=${n.code}&token=${encodeURIComponent(n.token)}&v=${n.v}&c=${n.cid}`);if(NET!==n)return;
  n.players=r.players;n.bots=r.bots;if(r.public!=null)n.pub=r.public;
  if(r.chat&&r.chat.length){n.chat=n.chat.concat(r.chat).slice(-50);n.cid=r.chat[r.chat.length-1].id}
  if(r.status==='open'&&r.seat!=null&&r.seat!==n.seat){n.seat=ME=r.seat;seatSave(n)} // someone before you left: you moved up a seat (seat 0 = you are now the host)
  if(r.status==='open'){lobbyRoom();return}
  if(r.state&&r.v>n.v&&!n.busy){n.v=r.v;n.status='playing';LASTMOVE=Date.now();applyState(r.state)}
  else if(n.status==='playing')idleCheck()}
 catch(e){if(NET===n&&(e.status===404||e.status===403)){lobby();$('#lm').innerHTML='<small>The lobby has closed.</small>';return}}
 finally{if(NET===n)n.timer=setTimeout(poll,900)}}
/* the first person in seat order who is still playing runs the bots; the next one watches the clock */
const IDLE_MS=6*60*1000; // a player who makes no move for this long is replaced by a bot
const runnerSeat=()=>{const h=G.ps.find(p=>p&&!p.bot);return h?h.i:-1};
function idleCheck(){if(!G||G.phase!=='play'||G.over||G.cur==null||RUNNING)return;const cp=G.ps[G.cur];if(!cp||cp.bot||G.cur===ME||Date.now()-LASTMOVE<IDLE_MS)return;
 const w=G.ps.find(p=>p&&!p.bot&&p.i!==G.cur);if(!w||w.i!==ME)return;
 cp.bot=true;G.pend=[];UNDO=null;log(`${esc(cp.name||'A player')} was away · a bot took over`);render();runBots()}
/* the idle player's own browser shows a countdown for the last minute; it uses its own LASTMOVE clock, which resets at about the same time as the watcher's */
const IDLE_WARN_MS=60*1000; // show the warning when this much time is left
function idleWarn(){let el=$('#idlew');
 const me=G&&G.ps[ME],show=NET&&NET.status==='playing'&&G&&G.phase==='play'&&!G.over&&G.cur===ME&&me&&!me.bot&&G.ps.some(p=>p&&!p.bot&&p.i!==ME),
  left=IDLE_MS-(Date.now()-LASTMOVE);
 if(!show||left>IDLE_WARN_MS){if(el)el.hidden=true;return}
 if(!el){el=document.createElement('div');el.id='idlew';document.body.appendChild(el)}
 const s=Math.ceil(left/1000);
 el.textContent=s>0?`You've been idle · a bot takes over your turn in ${Math.floor(s/60)}:${String(s%60).padStart(2,'0')}. Make a move to stay in.`:`You've been idle · a bot is taking over your turn any moment now.`;
 el.hidden=false}
setInterval(idleWarn,500);
function applyState(t){const was=G;let redo=null;NET.applying=true;
 try{G=hydrate(t);if(BOARD!==G.code){au();buildBoard()}else G.cells.forEach(drawCell);NET.last=ser();
  if(G.phase==='pick'){document.body.className='picking';if(MYPICK&&MYPICK.k===G.code&&!G.ps[ME])redo=MYPICK.ci;else pickScreen();return}
  if(PICKUI){PICKUI=false;closeModal()}document.body.className='';render();
  if(G.over){if(!was||!was.over)fin();return}}
 finally{if(NET)NET.applying=false;if(redo!=null)choose(redo)} // your corporation choice was not saved (someone saved first): choose it again on the newest game
 runBots()}
function setp(){const s=$('#set');s.hidden=!s.hidden;fillSet()}
function fillSet(){$('#set').innerHTML=`<b>Settings</b><label>Music volume <span id="vl">${Math.round(vol*100)}%</span><input type="range" min="0" max="100" value="${Math.round(vol*100)}" oninput="setVol(this.value)"></label><label class="chk"><input type="checkbox" ${SHOWDISC?'checked':''} onchange="setDisc(this.checked)">Show discounts on cards</label><button onclick="help()">How to play</button><button onclick="cardsPage()">Cards</button><button onclick="creditsPage()">Credits</button>${G?`<button onclick="lobby()">Leave to lobby</button><small>Lobby code: ${G.code}</small>`:''}`}
/* ---------- HOW TO PLAY: a step-by-step tutorial ----------
   Shown once before your first game (remembered in this browser as localStorage.ss_tut), and any time from Settings > How to play.
   TUT.p = the page you are on. TUT_PAGES says which main step (progress bar) each page belongs to: step 4 has 4 tile pages (Forest, Wetland, Fusion Plant, Ruin). */
let TUT={p:0,first:false};
const TUT_MAIN=[['Goal',()=>tIcon('co')],['Pays',()=>`<span class="hvp">${WREATH}</span>`],['Score',()=>tTile('settlement')],['Tiles',()=>tTile('forest')],['Cards',()=>CARDIC],['Resources',()=>resIcon('cr')],['Synergies',()=>synIc('industry')]];
const TUT_TILES=[['forest','f'],['wetland','w'],['power','p'],['ruin','x']]; // the tile pages of step 4: tile-art file name, tile letter
const TUT_PAGES=[0,1,2,3,3,3,3,4,5,6];
const tutSeen=()=>{try{return localStorage.ss_tut==='1'}catch(e){return false}};
/* small building blocks for the tutorial pages */
const tW=(n,c='lg')=>`<span class="hvp ${c}">${WREATH}${n!==''?`<span class="hvn">${n}</span>`:''}</span>`, // victory point wreath
 tBox=k=>`<span class="pb" style="--c:${RCOL[k]}">${resIcon(k)}</span>`, // an empty production box
 tTile=(n,c='')=>`<img class="tti ${c}" src="tile-art/${n}.png" alt="">`,
 tN=x=>`<b class="tnum">${x}</b>`, tS=x=>`<i class="tsy">${x}</i>`, tT=x=>`<span class="ttx">${x}</span>`,
 tR=(...a)=>`<div class="trw">${a.join('')}</div>`,
 TADJ='<svg class="tadj" viewBox="0 0 32 20" role="img" aria-label="next to"><polygon points="2,10 6,2 14,2 18,10 14,18 6,18"/><polygon class="b" points="14,10 18,2 26,2 30,10 26,18 18,18"/></svg>',
 TNO='<svg class="tno" viewBox="0 0 20 20" role="img" aria-label="not"><circle cx="10" cy="10" r="8"/><line x1="4.5" y1="15.5" x2="15.5" y2="4.5"/></svg>',
 TGEN='<svg class="tgen" viewBox="0 0 24 24" role="img" aria-label="each generation"><path d="M20 12a8 8 0 1 1-2.34-5.66"/><path d="M20 3.5v5h-5"/></svg>',
 TSTAR='<svg class="tstar" viewBox="0 0 20 20" aria-hidden="true"><polygon points="10,1 12.6,7 19,7.5 14,11.6 15.6,18 10,14.6 4.4,18 6,11.6 1,7.5 7.4,7"/></svg>',
 TWARN='<svg class="twarn" viewBox="0 0 20 20" aria-hidden="true"><circle cx="10" cy="10" r="9" fill="#e0b84a"/><rect x="9" y="4.5" width="2" height="7" rx="1" fill="#14260f"/><circle cx="10" cy="14.5" r="1.3" fill="#14260f"/></svg>';
/* one track gauge, finished: the same markup as the track bar at the top of the game (arc() in renderUI) */
function tutGauge(c,ic,nm,v,u,lit,t){let lv='';for(let i=0;i<t;i++){const d=180+(i+.5)*180/t,a=d*Math.PI/180;lv+=`<g class="glf${i<lit?' on':''}" transform="translate(${(85+68*Math.cos(a)).toFixed(1)} ${(88+68*Math.sin(a)).toFixed(1)}) rotate(${(d+90).toFixed(1)})"><polygon class="l1" points="0,-7.5 -4.6,0 0,7.5"/><polygon class="l2" points="0,-7.5 4.6,0 0,7.5"/></g>`}
 const ck='<svg class="ck" viewBox="0 0 14 14"><circle cx="7" cy="7" r="7" fill="#b9de8c"/><path d="M3.8 7.3l2.2 2.2 4.2-4.6" stroke="#14260f" stroke-width="1.8" fill="none" stroke-linecap="round" stroke-linejoin="round"/></svg>';
 return`<div class="ga ${c} done"><svg viewBox="0 0 170 104" aria-hidden="true"><path class="rim" d="M12 92 A73 73 0 0 1 158 92"/>${lv}<path class="dn" d="M22 92 A63 63 0 0 1 148 92"/></svg><div class="gac"><div class="gar"><span class="gai">${ic}</span><b class="gav">${v}${u?`<small>${u}</small>`:''}</b>${ck}</div><span class="tn">${nm}</span></div></div>`}
function tutPage(p){
 const prodCr=efR('+',1,'cr',1),stepPays=k=>tR(tS(k=='co'?'−':'+'),tIcon(k),tS('='),tW(1),tS('+'),prodCr);
 const tile=(n,name,txt,...rows)=>`<h3>Lay the tiles</h3><div class="ttp"><div class="ttpi">${tTile(n,'xl')}</div><div class="ttpb"><h4>${name}</h4><p>${txt}</p>${rows.join('')}</div></div>`;
 const hot=(n,name,rule)=>`<div class="thot"><div class="thh">${TSTAR}<h4>${name}</h4></div>${tTile(n,'lg')}${tR(tW(1),tT('per'),TADJ,tTile('forest','sm'),tT('/'),tTile('wetland','sm'))}${rule}<div class="tmax">${tT('max')}${tN(3)}${tT('per player')}</div></div>`;
 switch(p){
 case 0:return`<h3>Bring the world back to life</h3><div class="tgl">${[['co','CO₂','14','0'],['so','Soil','0','14%'],['we','Wetlands','0','9']].map(([k,n,a,b])=>`<div class="tcd">${tIcon(k)}<b>${n}</b>${tR(tN(a),tS('→'),`<b class="tnum on">${b}</b>`)}</div>`).join('')}</div>${tR('<span class="tbig">Most</span>',tW('','xl'),'<span class="tbig">wins</span>')}`;
 case 1:return`<h3>Each step earns twice</h3>${tR(tS('−'),tIcon('co'),tT('or'),tS('+'),tIcon('so'),tT('or'),tS('+'),tIcon('we'))}${tR(tS('='),tW(1,'xl'),tS('+'),prodCr)}${tR(tBox('cr'),tS('='),tT('production'))}`
  +`<div class="tnote">${tR(TWARN,tT('A full track no longer gives'),tW(''),tT('or'),prodCr)}</div>`
  +`<div class="tend">${tR(`<div class="panel tga">${tutGauge('k-co',CO2SVG,'CO₂ in the air',0,'T',0,14)+tutGauge('k-so',LEAF,'Soil',14,'%',14,14)+tutGauge('k-we',DROP,'Wetlands',9,'',9,9)}</div>`,tT('or'),tN(15),tT('generations'),tS('→'),tT('game ends'))}</div>`;
 case 2:return`<h3>Green neighbours, more points</h3><div class="thots">${hot('settlement','Settlement',tR(TNO,TADJ,tTile('settlement','sm')))}${hot('corridor','Wildlife Corridor',tR(tT('must touch'),tTile('forest','sm')))}</div>`;
 case 3:return tile('forest','Forest','Lowers CO₂ by one step. Placed next to a Wetland, it also gives you 2 Seeds.',stepPays('co'),tR(TADJ,tTile('wetland','sm'),tS('→'),efR('+',2,'se',0)),tR(tN(8),resIcon('se'),tS('→'),tTile('forest','sm')));
 case 4:return tile('wetland','Wetland','Raises the Wetlands track by one step.',stepPays('we'));
 case 5:return tile('power','Fusion Plant','Gives you Fusion Cell production. Next to a Settlement, it gives Credit production too.',tR(efR('+',1,'fc',1)),tR(TADJ,tTile('settlement','sm'),tS('→'),prodCr));
 case 6:return tile('ruin','Ruin','Blocks its hex. Clear it to get 3 Salvage, then you can build there.',tR(TNO,tTile('ruin','sm'),tT('blocked')),tR(tT('clear'),tS('→'),efR('+',3,'sa',0)));
 case 7:{const i=CARDS.findIndex(c=>c.n=='Cement Kiln Restart'),cd=CARDS[i<0?0:i]; // a real card that has both production and a one-time gain
  const L=(s,t,inner,y)=>`<div class="tlb ${s}" data-t="${t}"${y?` data-y="${y}"`:''}>${inner}</div>`,
   ty=[['#E8871E','#2A1400','Event','once'],['#4CBB17','#0F2506','Build','stays'],['#0047AB','#fff','Active','Action']].map(([c,x,n,d])=>`<span class="trw"><span class="tty" style="--t:${c};--x:${x}">${n}</span>${tT(d)}</span>`).join('');
  return`<h3>Reading a card</h3><div class="tcs"><svg class="tln" aria-hidden="true"></svg>`
   +`<div class="tcl">${L('tsl','.ix',tT('Price')+resIcon('cr'))}${L('tsl','.crq',tT('Requirement'))}${L('tsl','.fx .ef:first-child',tBox('cr')+tT('Production'))}${L('tsl','.csp',`<div class="tys">${ty}</div>`,'.cty b')}</div>`
   +`<div class="tcc"><div class="pcw">${cardHTML(cd,{},{full:true})}</div></div>`
   +`<div class="tcr">${L('tsr','.ctr img',tT('Synergy'))}${L('tsr','.fx .ef:nth-child(2)',tT('Gain once'))}<div class="tlb tsr tpts">${tW('')}${tT('Points')}<small>on cards that have them</small></div></div></div>`}
 case 8:{const rs=[['cr',''],['sa',tR(tS('='),tN(2),resIcon('cr'),tT('on'),synIc('industry'))],['re',tR(tS('='),tN(3),resIcon('cr'),tT('on'),synIc('engine'))],
   ['se',tR(tN(8),resIcon('se'),tS('→'),tTile('forest','sm'))],['fc',tR(TGEN,tN(1),resIcon('fc'),tS('→'),tN(1),resIcon('bc'))],['bc',tR(tN(8),resIcon('bc'),tS('→'),tIcon('so'),tN('+1'))]];
  return`<h3>Resources</h3><div class="trs">${rs.map(([k,x])=>`<div class="trc"><span class="trbig" style="--c:${RCOL[k]}">${resIcon(k)}</span><h4>${R[k]}</h4>${x}</div>`).join('')}</div>`}
 case 9:return`<h3>Synergies</h3><div class="tsg">${Object.keys(SYN).map(k=>`<div>${synIc(k)}<b>${SYN[k].n}</b></div>`).join('')}</div><h5>Examples</h5><div class="tex">${[
   tR(tN(3),synIc('science'),tT('played'),tS('→'),tT('unlocks a card')),tR(synIc('industry'),tT('cards'),tN('−2'),resIcon('cr')),
   tR(tT('play'),synIc('engine'),tS('→'),efR('+',1,'re',0)),tR(tW(1),tT('per'),tN(2),synIc('science'),tT('played'))].map(x=>`<div class="tep">${x}</div>`).join('')}</div>`}
 return''}
function help(first){$('#set').hidden=true;TUT={p:0,first:!!first};tutShow()}
function tutGo(p){TUT.p=Math.max(0,Math.min(TUT_PAGES.length-1,p));tutShow()}
function tutEnd(){try{localStorage.ss_tut='1'}catch(e){}closeModal();if(TUT.first&&G&&G.phase==='pick')pickScreen()}
function tutShow(){const p=TUT.p,m=TUT_PAGES[p],last=p===TUT_PAGES.length-1,t0=TUT_PAGES.indexOf(3);
 const dots=TUT_MAIN.map(([n,ic],i)=>`<button class="tdot${i===m?' cur':i<m?' done':''}" onclick="tutGo(${TUT_PAGES.indexOf(i)})" aria-label="${n}"${i===m?' aria-current="step"':''}><i>${i+1}</i>${ic()}${i===m?`<span>${n}</span>`:''}</button>`).join('<span class="tdl"></span>');
 const subs=m===3?`<div class="tsub">${TUT_TILES.map(([n,t],j)=>`<button class="tdot${t0+j===p?' cur':t0+j<p?' done':''}" onclick="tutGo(${t0+j})" aria-label="${LN[t]}"${t0+j===p?' aria-current="step"':''}>${tTile(n)}</button>`).join('')}</div>`:'';
 modal(`<div class="tut${TUT.first?' first':''}"><div class="tuh"><h2>How to play</h2><button onclick="tutEnd()">${TUT.first?'Skip':'Close'}</button></div><div class="tdots">${dots}</div>${subs}<div class="tpg">${tutPage(p)}</div>`
  +`<div class="tuf">${p?'<button onclick="tutGo(TUT.p-1)">← Back</button>':'<span></span>'}<span class="tct"><b class="tnum">${m+1}</b> / ${TUT_MAIN.length}</span>${last?`<button class="pri" onclick="tutEnd()">${TUT.first?'Start playing':'Close'}</button>`:'<button class="pri" onclick="tutGo(TUT.p+1)">Next →</button>'}</div></div>`);
 if(!TUT.first)dismiss(); // opened from Settings: clicking outside closes it
 if(p===7){requestAnimationFrame(tutLines);setTimeout(tutLines,300)}}
/* "Reading a card": each label is moved level with the part of the card it explains, then a line is drawn from the label to that part.
   The positions are measured from the real card on screen (getBoundingClientRect), so the lines stay right at any window size. */
function tutLines(){const st=document.querySelector('.tcs');if(!st)return;const card=st.querySelector('.pc'),svg=st.querySelector('.tln');if(!card||!svg)return;
 const sr=st.getBoundingClientRect(),used={l:[],r:[]};let d='';
 st.querySelectorAll('.tlb[data-t]').forEach(el=>{const tg=card.querySelector(el.dataset.t),yt=el.dataset.y?card.querySelector(el.dataset.y):tg;if(!tg||!yt)return;
  const s=el.classList.contains('tsl')?'l':'r',a=tg.getBoundingClientRect(),b=yt.getBoundingClientRect(),ty=b.top+b.height/2-sr.top,h=el.offsetHeight;let y=ty;
  for(const q of used[s])if(y-h/2<q.y+q.h/2+8&&y+h/2>q.y-q.h/2-8)y=q.y+q.h/2+8+h/2; // two labels on the same side never overlap
  used[s].push({y,h});el.style.top=y+'px';
  const e=el.getBoundingClientRect(),x1=(s=='l'?e.right:e.left)-sr.left,x2=(s=='l'?a.left:a.right)-sr.left,xm=x1+(s=='l'?24:-24);
  d+=`<path d="M${x1.toFixed(1)} ${y.toFixed(1)}H${xm.toFixed(1)}V${ty.toFixed(1)}H${x2.toFixed(1)}"/>`});
 svg.setAttribute('viewBox',`0 0 ${sr.width.toFixed(1)} ${sr.height.toFixed(1)}`);svg.innerHTML=d}
addEventListener('resize',()=>{if(document.querySelector('.tcs'))tutLines()});
const tgh=()=>$('#hand').classList.toggle('open');

/* ---------- RENDER ---------- */
const pine=(x,b,h,w,c1,c2)=>`<g class="tree"><path d="M${x} ${b-h}L${x-w} ${b}H${x}Z" fill="${c1}"/><path d="M${x} ${b-h}L${x+w} ${b}H${x}Z" fill="${c2}"/><rect x="${x-1}" y="${b}" width="2" height="2.5" fill="#6a4f3d"/></g>`;
const ART={
f:pine(-11,7,16,6,'#4c8a62','#3b7451')+pine(11,8,18,6.5,'#4c8a62','#3b7451')+pine(0,10,24,8,'#5a9b6c','#437f58')+'<polygon points="-18,8 -15,3 -10,3 -8,8" fill="#9bbd6c"/><polygon points="9,10 12,6 17,6 19,10" fill="#8fb26a"/>',
w:'<ellipse cy="2" rx="22" ry="11" fill="#dfe6c8" opacity=".65"/><ellipse cy="2" rx="19" ry="9.2" fill="#5fa6a8"/><ellipse class="rip" cy="2" rx="9" ry="4" fill="#b2e3e2" opacity=".55"/><ellipse cx="-9" cy="4" rx="4" ry="1.8" fill="#8bbf6e"/><ellipse cx="8" cy="0" rx="3.4" ry="1.6" fill="#8bbf6e"/><path d="M-16-2L-17-9M-13-1L-13-8M15-2L16-9" stroke="#6f9a4c" stroke-width="1.5"/>',
s:'<path d="M0-18L11-13L0-8L-11-13Z" fill="#dacfba"/><path d="M-11-13L0-8V8L-11 3Z" fill="#c3b59d"/><path d="M0-8L11-13V3L0 8Z" fill="#a89a85"/><ellipse cx="-4" cy="-13" rx="5" ry="2.2" fill="#6aa27a"/><path d="M-9-7l3 1.2v3l-3-1.2zM-9-1l3 1.2v3l-3-1.2zM3-6.5l3-1.2v3l-3 1.2zM3-.5l3-1.2v3L3 3.7z" fill="#6c7a70"/><path d="M-11-6Q-12 0-10 2M10-9Q11-4 10 0" stroke="#5f9a70" stroke-width="2" fill="none"/>',
p:'<path d="M0-8L12-3L0 2L-12-3Z" fill="#a8745a"/><path d="M-12-3L0 2V10L-12 5Z" fill="#8a5a44"/><path d="M0 2L12-3V5L0 10Z" fill="#74483a"/><rect x="4" y="-17" width="5" height="12" fill="#7a4a38"/><circle class="glow" cx="-4" cy="-1" r="4" fill="#a4ecf2"/><path d="M0-12L-4-3H0L-2 4L4-5H0Z" fill="#d6f7ff"/>',
c:'<path d="M-18 6Q0-12 18 6" stroke="#5c8a5e" stroke-width="7" fill="none" stroke-linecap="round"/><path d="M-18 6Q0-12 18 6" stroke="#8fc07a" stroke-width="2" fill="none" stroke-dasharray="2 4"/><circle cx="-8" cy="-2" r="3" fill="#cfe5a8"/><circle cx="8" cy="-2" r="3" fill="#cfe5a8"/>',
R:'<polygon points="-15,6 -10,-4 -4,-1 -1,-10 6,-3 11,-6 16,6" fill="#b9a8a0"/><polygon points="-1,-10 6,-3 0,6 -4,-1" fill="#9a8a84"/><rect x="-14" y="-1" width="8" height="3" fill="#8a5a44" transform="rotate(-18 -10 0)"/><rect x="8" y="-4" width="3" height="9" fill="#7a4a38"/>'};
const peb=c=>`<g transform="translate(${c.id%5-2},${c.id%3-1})"><ellipse cx="-7" cy="3" rx="4.2" ry="2.4" fill="#7d7f80"/><ellipse cx="-7.5" cy="2" rx="3" ry="1.5" fill="#a7a9a8"/><ellipse cx="6" cy="-2" rx="3" ry="1.8" fill="#85878a"/><ellipse cx="5.6" cy="-2.7" rx="2" ry="1" fill="#b2b4b2"/><ellipse cx="1" cy="6" rx="2" ry="1.2" fill="#8d8f90"/></g>`;
const badge=o=>`<g transform="translate(0,${(11*KV).toFixed(1)}) scale(.85)">${symG(o)}</g>`;
/* ---------- BOARD GEOMETRY: a seamless honeycomb. Ground is drawn in code (clay texture tile-art/clay.jpg, clipped to an exact hexagon);
   the trees, ponds, buildings and ruins are separate pictures in tile-art/props/ drawn on top. ---------- */
const HCOL=53.7,HTOP=HCOL/Math.sqrt(3)*.716,HSIDE=HTOP/2,HROW=1.5*HTOP,HWALL=5,HPS=HCOL/(195*.97),BSC=.8; // column step, half hex height, row step, side wall, prop scale, board scale
const HEX=[[0,-HTOP],[HCOL/2,-HSIDE],[HCOL/2,HSIDE],[0,HTOP],[-HCOL/2,HSIDE],[-HCOL/2,-HSIDE]],hpts=a=>a.map(p=>p[0].toFixed(2)+','+p[1].toFixed(2)).join(' ');
const hrnd=(i,k)=>{const x=Math.sin(i*12.9898+k*78.233)*43758.5453;return x-Math.floor(x)};
function groundSVG(i){const H=HEX,W=HWALL;let s=`<polygon points="${hpts([H[2],H[3],[0,HTOP+W],[HCOL/2,HSIDE+W]])}" fill="#24615a"/><polygon points="${hpts([H[3],H[4],[-HCOL/2,HSIDE+W],[0,HTOP+W]])}" fill="#2f7a72"/>`;
 const tw=88,th=56,ox=-tw/2+(hrnd(i,1)-.5)*20,oy=-th/2+(hrnd(i,2)-.5)*8;
 s+=`<g clip-path="url(#hexclip)"><image href="tile-art/clay.jpg" x="${ox.toFixed(1)}" y="${oy.toFixed(1)}" width="${tw}" height="${th}" preserveAspectRatio="none"${hrnd(i,3)>.5?' transform="scale(-1,1)"':''}/>`;
 [.10,.07,-.02,-.08,-.05,.04].forEach((l,k)=>{s+=`<polygon points="${hpts([[0,0],H[k],H[(k+1)%6]])}" fill="${l>0?'#fff':'#000'}" fill-opacity="${Math.abs(l)}"/>`});s+='</g>';
 for(let k=0;k<3;k++){const x=(hrnd(i,k+20)-.5)*30,y=(hrnd(i,k+30)-.5)*16,r=1+hrnd(i,k+40)*1.6;s+=`<ellipse cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" rx="${r.toFixed(2)}" ry="${(r*.6).toFixed(2)}" fill="#8f8f8c"/><ellipse cx="${(x-.3).toFixed(1)}" cy="${(y-.3).toFixed(1)}" rx="${(r*.6).toFixed(2)}" ry="${(r*.35).toFixed(2)}" fill="#b3b3ae"/>`}
 return s+`<polygon points="${hpts(HEX)}" fill="none" stroke="#3a2a1c" stroke-opacity=".45" stroke-width=".7" stroke-linejoin="round"/><polygon points="${hpts(HEX.map(([x,y])=>[x*.965,y*.965]))}" fill="none" stroke="#fff" stroke-opacity=".12" stroke-width=".4" stroke-linejoin="round"/>`}
const TG={x:-33.85,y:-31.7,w:67.69,h:60.47},TNAME={'':'blank',f:'forest',R:'ruin',p:'power',c:'corridor',w:'wetland',s:'settlement'};
const tileImg=t=>TILEDATA[TNAME[t]]?`<use href="#ti-${TNAME[t]}"/>`:`<image class="ti" href="tiles/${TNAME[t]}.png" x="${TG.x}" y="${TG.y}" width="${TG.w}" height="${TG.h}" onerror="tileFail(this,'${t}')"/>`;
const tileOver=t=>(t=='w'||t=='s')?tileImg(t):tileImg(t);
function tileFail(el,t){console.warn('Tile image not found:',el.getAttribute('href'));if(/blank\.png/.test(el.getAttribute('href'))){el.remove();window.NOTILES=1;document.querySelectorAll('.cell').forEach(g=>g.classList.add('noimg'));return}el.setAttribute('href','tiles/blank.png');if(t&&ART[t]){const g=document.createElementNS(NS,'g');g.setAttribute('transform','translate(0,-3)');g.innerHTML=ART[t];el.after(g)}}
function checkImages(){['tiles/blank','tiles/forest','tiles/power','tiles/corridor','tiles/ruin','ui/gear','ui/logo','ui/logo-icon','ui/generation','ui/pip-on','ui/pip-off','ui/pip-now'].forEach(n=>{const i=new Image();i.onload=()=>console.log('OK     ',n+'.png',i.width+'x'+i.height);i.onerror=()=>console.error('MISSING',n+'.png','(looked for',new URL(n+'.png',location.href).href+')');i.src=n+'.png?'+Date.now()})}
function drawCell(c){const k=(c.t||'')+(c.o??'');if(c.dk===k)return;const first=c.dk===undefined;c.dk=k;
 const g=document.getElementById('h'+c.id);g.querySelector('.hx').setAttribute('class','hx '+(c.t||''));
 const who=c.o!=null&&G.ps[c.o]?` · ${G.ps[c.o].c.n}`:'';
 g.classList.toggle('noimg',!!window.NOTILES);g.querySelector('title').textContent=c.t?LN[c.t]+who:'';
 /* a placed tile is drawn in two parts: its surface inside the hexagon (with the grid line on top), and the parts that rise above it
    (trees, reeds, ruin walls) in a layer above every tile, so no grid line or neighbouring tile ever cuts through them */
 const pc=first?'':' class="popf"',u=c.t?`<use href="#ti-${TNAME[c.t]}"`:'';
 g.querySelector('.tl').innerHTML=c.t?`<g${pc}>${u} clip-path="url(#hexclip)"/></g><polygon points="${hpts(HEX)}" fill="none" stroke="#3a2a1c" stroke-opacity=".45" stroke-width=".7" stroke-linejoin="round"/>`:'';
 const rz=document.getElementById('r'+c.id),bz=document.getElementById('b'+c.id);
 if(rz)rz.innerHTML=c.t?`<g${pc}>${u} clip-path="url(#riseclip)"/></g>`:'';if(bz)bz.innerHTML=c.o!=null?badge(c.o):''}
/* best places: a Forest next to a Wetland or your own Wildlife Corridor; a Corridor touching a Wetland or 2+ Forests. If there are none, every legal place glows */
function best(t,v){const n=c=>nb(c),f=t=='f'?v.filter(c=>n(c).some(x=>x.t=='w'||(x.t=='c'&&x.o===ME))):t=='c'?v.filter(c=>n(c).filter(x=>x.t=='f'||x.t=='w').length>=2):v;return f.length?f:v}
function mark(){const v=typeof G.pend[0]=='string'&&myTurn()?valid(G.pend[0]):[],bv=v.length?best(G.pend[0],v):[];G.cells.forEach(c=>{const e=document.getElementById('h'+c.id);e.classList.toggle('ok',bv.includes(c));e.classList.toggle('ok2',v.includes(c)&&!bv.includes(c))})}
function fx(c,t){const g=document.createElementNS(NS,'g'),col={w:'#c7ecff',f:'#a5df84',s:'#f3dcae',p:'#b4eeff',c:'#bfe99a',r:'#d3c3b0',x:'#ffb36b',u:'#ffb36b',z:'#f3dcae'}[t];g.setAttribute('transform',`translate(${c.x},${c.y})`);let h='';
 if(t=='w')for(let i=0;i<3;i++)h+=`<circle class="ring" r="6" style="animation-delay:${i*.18}s"/>`;
 for(let i=0;i<9;i++){const a=i/9*6.28,d=24+Math.random()*14,w=t=='w';h+=`<circle class="pt" r="${w?2.5:2}" fill="${col}" style="--dx:${(Math.cos(a)*d).toFixed(1)}px;--dy:${(w?-20-Math.random()*20:Math.sin(a)*d*FY).toFixed(1)}px"/>`}
 g.innerHTML=h;$('#fx').appendChild(g);setTimeout(()=>g.remove(),1300)}
const seg=(n,t)=>Array.from({length:t},(_,i)=>`<i class="${i<n?'on':''}"></i>`).join('');
const nm=k=>R[k.slice(0,2)];
function txt(cd){return cd.f.map(t=>{const a=t[0],b=t.slice(1),n=b.slice(2);
 if(a=='P')return`${n>0?'+':''}${n} ${nm(b)} prod`;
 if(a=='G')return b=='tl'?'1 Cr per tile you own (max 8)':`Gain ${n} ${nm(b)}`;
 if(a=='T')return{co:'Lower CO₂ 1',so:'+1 Soil',we:'+1 Wetlands'}[b];
 if(a=='L')return(b=='r'?'':'Place ')+LN[b];
 if(a=='D')return`Draw ${b}`;if(a=='V')return`${b} VP`;
 const[l,r]=b.split('/');return`Action: ${l.slice(2)} ${nm(l)} → ${r[0]=='T'?{co:'CO₂ -1',so:'+1 Soil'}[r.slice(1)]:r.slice(2)+' '+nm(r)}`}).join(' · ')}
const RCOL={cr:'#e3c75f',sa:'#aab3b8',re:'#b9a0dc',se:'#97cc70',fc:'#86dcec',bc:'#a99280'};
const slug=n=>n.toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,''),IMGX={};
const DGX=[0,29,68,105,142,179,221,251,291,329],DGW=[27,37,35,35,35,40,28,38,36,41];
const numHTML=n=>String(n).split('').map(d=>{const k=d==0?9:d-1;return`<i class="dg" style="width:${(DGW[k]/46).toFixed(3)}em;background-position:-${(DGX[k]/46).toFixed(3)}em 0"></i>`}).join('');
const CIMG={};
const corpImageNames=()=>console.log(CORPS.map(c=>`corps/${slug(c.n)}.png`).join('\n'));
/* icon=true uses the logo without its name text (corps/<name>-icon.png) */
function mono(c,icon){const s=slug(c.n)+(icon?'-icon':''),k=CIMG[s];
 return`<span class="mono${k===1?' img':''}${icon?' ico':''}" style="--h:${c.h}"><span>${c.n[0]}</span>${k===0?'':`<img src="corps/${s}.png" alt="" onload="CIMG['${s}']=1;this.parentNode.classList.add('img')" onerror="CIMG['${s}']=0;this.remove()">`}</span>`}
const RIMG={},RFILE={cr:'credits',sa:'salvage',re:'rare-earths',se:'seeds',fc:'fusion-cells',bc:'biochar'},resSlug=k=>RFILE[k];
const resourceImageNames=()=>console.log(Object.keys(R).map(k=>`resources/${resSlug(k)}.png`).join('\n'));
function resIcon(k){const s=resSlug(k),v=RIMG[s];return`<em class="ri${v===1?' img':''}"><span>${RI[k]}</span>${v===0?'':`<img src="resources/${s}.png" alt="" onload="RIMG['${s}']=1;this.parentNode.classList.add('img')" onerror="RIMG['${s}']=0;this.remove()">`}</em>`}
const cardImageNames=()=>console.log(CARDS.map(c=>`cards/${slug(c.n)}.png`).join('\n'));
const CO2SVG='<img src="ui/track-co2.svg" alt="CO₂">';
const TSYM={co:CO2SVG,so:LEAF,we:DROP};
const tIcon=k=>`<span class="ts t-${k}">${TSYM[k]}</span>`;
const CARDIC='<span class="mcard"></span>';
const efR=(sg,n,k,prod)=>`<span class="ef"><span class="n">${sg}${n}</span>${prod?`<span class="pb" style="--c:${RCOL[k]}">${resIcon(k)}</span>`:resIcon(k)}</span>`;
const TFILE={f:'forest',w:'wetland',s:'settlement',p:'power',c:'corridor',r:'ruin',x:'ruin',u:'forest',z:'settlement'};
const synIc=k=>`<img class="syi" src="ui/syn/${k}.svg" alt="${SYN[k]?SYN[k].n:k}" title="${SYN[k]?SYN[k].n:k}">`;
const tileIc=t=>`<span class="tl"><img src="tile-art/${TFILE[t]}.png" alt="${LN[t]}" title="${LN[t]}"></span>`;
const TKN='<span class="tkn" title="Token on this card"></span>';
/* one effect as card symbols */
function fx1(t){const a=t[0],b=t.slice(1);let m;
 if(a=='C'){const[n,x]=b.split(':');return x?`<span class="ef nb"><span class="tx">Discard</span><span class="n">1</span>${synIc(x)}<span class="tx">or</span><span class="n">${n}</span>${CARDIC}</span>`:`<span class="ef nb"><span class="tx">Discard</span><span class="n">${n}</span>${CARDIC}<span class="tx">to play</span></span>`}
 if(a=='J')return`<span class="ef"><span class="tx">Steal</span><span class="n">${b}</span>${CARDIC}<span class="tx">at random from a rival</span></span>`;
 if(a=='N')return`<span class="ef"><span class="tx">A rival discards</span><span class="n">${b}</span>${CARDIC}<span class="tx">at random</span></span>`;
 if(t.startsWith('tok'))return`<span class="ef"><span class="n">+${t.slice(3)}</span>${TKN}</span>`;
 if(a=='P'){const n=b.slice(2);return efR(n>0?'+':'',n,b.slice(0,2),1)}
 if(a=='G'){m=b.match(/^(\w\w)(-?\d+)(\/t)?$/);return m[3]?`<span class="ef"><span class="n">+${m[2]}</span>${resIcon(m[1])}<span class="tx">per tile you own</span></span>`:efR('+',m[2],m[1],0)}
 if(a=='T')return`<span class="ef"><span class="n">${b=='co'?'−':'+'}</span>${tIcon(b)}</span>`;
 if(t=='Lz')return`<span class="ef">${tileIc('s')}<span class="tx">Place a Settlement · +2 VP per touching</span>${tileIc('p')}</span>`;
 if(a=='L')return`<span class="ef">${tileIc(b)}<span class="tx">${(b=='r'?'':'Place ')+LN[b]}</span></span>`;
 if(a=='D')return`<span class="ef"><span class="n">+${b}</span>${CARDIC}</span>`;
 if(a=='V'&&/^-?\d+$/.test(b))return`<span class="ef"><span class="n">${b}</span><span class="tx">VP</span></span>`;
 if(a=='Q'||a=='X')return`<span class="ef"><span class="tx">${a=='Q'?'Steal from a rival':'A rival loses'}</span><span class="n">${b.slice(2)}</span>${resIcon(b.slice(0,2))}</span>`;
 if(a=='Z')return`<span class="ef"><span class="tx">A rival loses</span><span class="n">−${b.slice(2)}</span><span class="pb" style="--c:${RCOL[b.slice(0,2)]}">${resIcon(b.slice(0,2))}</span></span>`;
 if(a=='U')return`<span class="ef">${tileIc('f')}<span class="tx">Remove one of your Forests</span></span>`;
 if(a=='M')return`<span class="ef nb"><span class="n">${b.slice(2)}×</span><span class="tx">current</span>${resIcon(b.slice(0,2))}</span>`;
 if(a=='B')return`<span class="ef"><span class="tx">Rivals lose all</span>${resIcon(b)}<span class="tx">· you gain half</span></span>`;
 if(a=='S')return`<span class="ef"><span class="tx">Take the next card that places</span>${tileIc(b)}</span>`;
 if(a=='F'){const[x,g]=b.split('.');return`<span class="ef"><span class="n">+1</span>${CARDIC}</span><span class="ef sub"><span class="tx">Not</span>${synIc(x)}<span class="tx">? Discard it:</span>${efR('+',g.slice(2),g.slice(0,2),0)}</span>`}
 if(a=='Y'){const m=b.match(/^(\d+)(\w\w)(\d+)$/);return`<span class="ef nb"><span class="tx">Discard up to</span><span class="n">${m[1]}</span>${CARDIC}<span class="tx">:</span>${efR('+',m[3],m[2],0)}<span class="tx">each</span></span>`}
 if(a=='H')return`<span class="ef">${resIcon(b)}<span class="tx">never become</span>${resIcon('bc')}</span>`;
 if(m=t.match(/^I(\w)(\d+)(\w\w)$/))return`<span class="ef"><span class="n">+1</span>${resIcon(m[3])}<span class="tx">per</span>${tileIc(m[1])}</span><span class="ef sub"><span class="tx">each generation, max ${m[2]}</span></span>`;
 if(t=='VC')return`<span class="ef"><span class="tx">Per full track:</span>${tIcon('co')}<span class="n">1</span>${tIcon('so')}<span class="n">1</span>${tIcon('we')}<span class="n">2</span><span class="tx">VP</span></span>`;
 if(t.startsWith('A{')){const[c,g]=t.slice(2,-1).split(':');return`<span class="ef act${c?'':' free'}"><span class="tx">${c?'Action':'Action:'}</span>${c?c.split(',').map(x=>x.startsWith('dc')?`<span class="tx">discard</span><span class="n">${x.slice(2)}</span>${CARDIC}`:`<span class="n">${x.slice(2)}</span>${resIcon(x.slice(0,2))}`).join('')+'<span class="tx">→</span>':''}${g.split(',').map(fx1).join('')}</span>`}
 if(t.startsWith('W{')){const[w,g]=t.slice(2,-1).split(':'),[k,x]=w.split('.');
  const l=k=='play'?(x=='E'?'<span class="tx">When you play an Event</span>':`<span class="tx">When you play</span>${synIc(x)}`):k=='place'?`<span class="tx">When you place</span>${tileIc(x)}`:k=='any'?`<span class="tx">When anyone places</span>${tileIc(x)}`:k=='rival'?`<span class="tx">When a rival plays</span>${synIc(x)}`:k=='discard'?`<span class="tx">When you discard a card</span>`:`<span class="tx">When anyone ${x=='co'?'lowers':'raises'}</span>${tIcon(x)}`;
  return`<span class="ef">${l}<span class="tx">:</span>${g.split(',').map(fx1).join('')}</span>`}
 if(m=t.match(/^K\{(\w+):(\d+)\}$/))return`<span class="ef">${m[1]=='all'?'<span class="tx">All your cards</span>':`${synIc(m[1])}<span class="tx">cards</span>`}<span class="tx">cost</span><span class="n">−${m[2]}</span></span>`;
 if(m=t.match(/^VS(\d*)\{(.+):(\d+)\}$/))return`<span class="ef"><span class="tx">Game end</span><span class="n">${m[1]||1}</span><span class="tx">VP per</span>${+m[3]>1?`<span class="n">${m[3]}</span>`:''}${m[2].startsWith('syn.')?synIc(m[2].slice(4))+'<span class="tx">played</span>':tileIc(m[2])}</span>`;
 if(m=t.match(/^VT(\d+)$/))return`<span class="ef"><span class="tx">Game end</span><span class="n">1</span><span class="tx">VP per</span>${m[1]>1?`<span class="n">${m[1]}</span>`:''}${TKN}</span>`;
 return''}
function fxHTML(cd){const h=cd.f.map(fx1).join('');return cd.y=='A'?h.split('<span class="tx">Game end</span>').join(''):h} // Active cards don't show the "Game end" label
/* requirement shown on the card picture; red when you don't meet it */
function reqHTML(cd){const r=cd.q;if(!r)return'';{const o=r.match(/^own\.(\w)(\d*)$/);if(o)return`<span class="tx">Own ${+o[2]>1?o[2]:'a'}</span>${tileIc(o[1])}`}const m=r.match(/^(co|so|we|syn\.(\w+))(>=|<=)(\d+)$/);if(!m)return'';
 if(m[2])return`<span class="n">${m[4]}</span>${synIc(m[2])}<span class="tx">played</span>`;return`${tIcon(m[1])}<span class="tx">${m[3]=='>='?'min':'max'}</span><span class="n">${m[4]}${m[1]=='so'?'%':''}</span>`}
function reqTxt(cd){const r=cd.q;if(!r)return'';{const o=r.match(/^own\.(\w)(\d*)$/);if(o)return`Requires: you own ${+o[2]>1?o[2]+' '+LN[o[1]]+'s':'a '+LN[o[1]]}`}const m=r.match(/^(co|so|we|syn\.(\w+))(>=|<=)(\d+)$/);if(!m)return'';
 if(m[2])return`Requires: ${m[4]} ${SYN[m[2]].n} cards played`;const nm={co:'CO₂',so:'Soil',we:'Wetlands'}[m[1]];return`Requires: ${nm} ${m[4]}${m[1]=='so'?'%':''} or ${m[3]=='>='?'more':'less'}`}
/* card design: spine (type + tags), framed arch photo, name plaque, effect panel, description, wreath for VP */
const WREATH='<svg viewBox="0 0 48 48" aria-hidden="true"><path d="M21.77 39.84 L20.49 39.61 L19.23 39.27 L18.01 38.83 L16.82 38.30 L15.68 37.67 L14.60 36.94 L13.57 36.14 L12.62 35.25 L11.74 34.28 L10.95 33.25 L10.24 32.16 L9.62 31.01 L9.10 29.82 L8.67 28.59 L8.35 27.33 L8.13 26.04 L8.02 24.74 L8.01 23.44 L8.11 22.14 L8.31 20.86 L8.62 19.59 L9.03 18.35 L9.54 17.15 L10.14 16.00 L10.84 14.90 L11.62 13.86 L12.49 12.89 L13.43 11.99 L14.45 11.17 L15.52 10.43" fill="none" stroke="#2b2300" stroke-width="1.4" stroke-linecap="round"/><path d="M26.23 39.84 L27.51 39.61 L28.77 39.27 L29.99 38.83 L31.18 38.30 L32.32 37.67 L33.40 36.94 L34.43 36.14 L35.38 35.25 L36.26 34.28 L37.05 33.25 L37.76 32.16 L38.38 31.01 L38.90 29.82 L39.33 28.59 L39.65 27.33 L39.87 26.04 L39.98 24.74 L39.99 23.44 L39.89 22.14 L39.69 20.86 L39.38 19.59 L38.97 18.35 L38.46 17.15 L37.86 16.00 L37.16 14.90 L36.38 13.86 L35.51 12.89 L34.57 11.99 L33.55 11.17 L32.48 10.43" fill="none" stroke="#2b2300" stroke-width="1.4" stroke-linecap="round"/><ellipse cx="21.22" cy="39.76" rx="4.4" ry="2.2" transform="rotate(162.0 21.22 39.76)" fill="#D9AE2A" stroke="#2b2300" stroke-width=".7"/><ellipse cx="26.78" cy="39.76" rx="4.4" ry="2.2" transform="rotate(-162.0 26.78 39.76)" fill="#D9AE2A" stroke="#2b2300" stroke-width=".7"/><ellipse cx="15.40" cy="37.49" rx="4.4" ry="2.2" transform="rotate(184.5 15.40 37.49)" fill="#D9AE2A" stroke="#2b2300" stroke-width=".7"/><ellipse cx="32.60" cy="37.49" rx="4.4" ry="2.2" transform="rotate(-184.5 32.60 37.49)" fill="#D9AE2A" stroke="#2b2300" stroke-width=".7"/><ellipse cx="10.89" cy="33.18" rx="4.4" ry="2.2" transform="rotate(207.0 10.89 33.18)" fill="#D9AE2A" stroke="#2b2300" stroke-width=".7"/><ellipse cx="37.11" cy="33.18" rx="4.4" ry="2.2" transform="rotate(-207.0 37.11 33.18)" fill="#D9AE2A" stroke="#2b2300" stroke-width=".7"/><ellipse cx="8.38" cy="27.46" rx="4.4" ry="2.2" transform="rotate(229.5 8.38 27.46)" fill="#D9AE2A" stroke="#2b2300" stroke-width=".7"/><ellipse cx="39.62" cy="27.46" rx="4.4" ry="2.2" transform="rotate(-229.5 39.62 27.46)" fill="#D9AE2A" stroke="#2b2300" stroke-width=".7"/><ellipse cx="8.24" cy="21.22" rx="4.4" ry="2.2" transform="rotate(252.0 8.24 21.22)" fill="#D9AE2A" stroke="#2b2300" stroke-width=".7"/><ellipse cx="39.76" cy="21.22" rx="4.4" ry="2.2" transform="rotate(-252.0 39.76 21.22)" fill="#D9AE2A" stroke="#2b2300" stroke-width=".7"/><ellipse cx="10.51" cy="15.40" rx="4.4" ry="2.2" transform="rotate(274.5 10.51 15.40)" fill="#D9AE2A" stroke="#2b2300" stroke-width=".7"/><ellipse cx="37.49" cy="15.40" rx="4.4" ry="2.2" transform="rotate(-274.5 37.49 15.40)" fill="#D9AE2A" stroke="#2b2300" stroke-width=".7"/><ellipse cx="14.82" cy="10.89" rx="4.4" ry="2.2" transform="rotate(297.0 14.82 10.89)" fill="#D9AE2A" stroke="#2b2300" stroke-width=".7"/><ellipse cx="33.18" cy="10.89" rx="4.4" ry="2.2" transform="rotate(-297.0 33.18 10.89)" fill="#D9AE2A" stroke="#2b2300" stroke-width=".7"/><circle cx="24" cy="24" r="10.6" fill="#2f3d36" stroke="#2b2300" stroke-width="1.4"/><circle cx="24" cy="24" r="8.6" fill="none" stroke="#E0A81C" stroke-width=".8"/></svg>';
const synHTML=cd=>cd.s.length?`<span class="ctr">${cd.s.filter(k=>SYN[k]).map(k=>{const y=SYN[k];return`<img src="ui/syn/${k}.svg" alt="${y.n}" title="${y.n}${y.pay?` · 1 ${R[y.pay]} pays ${y.v} Cr toward this card`:''}">`}).join('')}</span>`:'';
/* CARD BACKGROUNDS: each card shows its own spot from one of the scene pictures (ui/card-bg-1.jpg ...), picked from its name so a card always looks the same.
   To add or swap scenes: put the pictures in ui/ and list them here. */
const CARD_SCENES=['ui/card-bg-1.jpg','ui/card-bg-2.jpg','ui/card-bg-3.jpg'];
function cardBg(n){let h=7;for(const ch of n)h=(h*31+ch.charCodeAt(0))>>>0;return`--cbg:url(${CARD_SCENES[h%CARD_SCENES.length]});--cbx:${(h>>3)%101}%;--cby:${(h>>11)%101}%;`}
function cardHTML(cd,p,o={}){const c=SHOWDISC&&!o.full&&G&&p===G.ps[ME]?cost(p,cd):cd.c,s=slug(cd.n),v=cd.f.find(t=>/^V-?\d+$/.test(t)),vp=v?v.slice(1):'',rq=cd.q?`<em class="crq${G&&p.tab&&!reqOk(p,cd)?' bad':''}" title="${reqTxt(cd)}">${reqHTML(cd)}</em>`:'';
 const cx=cd.f.reduce((n,t)=>n+(/^V-?\d+$/.test(t)?0:/^([AWK]\{|VS|VT|VC|[QXZ]|C\d+:)/.test(t)?3:1),0); // long effect text gets smaller type so it fits
 return`<div class="pc ${cd.y}${vp?' hv':''}${cx>=6?' lf2':cx>=4?' lf':''}${o.no?' no':''}${o.used?' used':''}" style="${cardBg(cd.n)}${o.st||''}"><span class="ix">${c}</span>${synHTML(cd)}<div class="csp"><div class="cty"><b>${{E:'Event',B:'Build',A:'Active'}[cd.y]}</b></div></div><div class="ccl"><div class="art"><div class="cai">${IMGX[s]?'':`<img src="cards/${s}.png" alt="" onerror="IMGX['${s}']=1;this.remove()">`}</div>${rq}${o.tok?`<em class="ctk" title="Tokens on this card">${TKN}<b>${o.tok}</b></em>`:''}${o.need?'<em class="cnc">Need Credits</em>':''}</div><div class="cpl"><h4>${cd.n}</h4></div><div class="fx">${fxHTML({...cd,f:cd.f.filter(t=>!/^V-?\d+$/.test(t))})}</div><div class="cbt"><p class="cds">${esc(cd.fl||'')}</p>${vp?`<span class="cwv">${WREATH}<b>${vp}</b></span>`:''}</div></div></div>`}
const cardsGrid=(p,ids=p.tab)=>ids.length?`<div class="pcg">${ids.map(id=>`<div class="pcw">${cardHTML(CARDS[id],p,{used:p.used.includes(id),tok:(p.tok||{})[id]})}</div>`).join('')}</div>`:'<div class="none">No cards played yet.</div>';
function dismiss(){$('#modal').onclick=e=>{if(e.target.id=='modal')closeModal()}}
/* filter bar for the played-cards views (player profile, your played cards). It looks like the Cards page bar,
   but keeps its own filters in PF, so the Cards page filters (CF) are not changed. PFV redraws the view that is open. */
let PF={s:new Set(),y:new Set()},PFV=null;
const PF_TY={B:'Build',A:'Active',E:'Event'},PF_TC={B:'#4CBB17',A:'#0047AB',E:'#FF5F1F'};
const pfShown=ids=>ids.filter(id=>{const cd=CARDS[id];return(!PF.y.size||PF.y.has(cd.y))&&[...PF.s].every(k=>cd.s.includes(k))});
function pfBar(ids){if(!ids.length)return'';const sy=Object.keys(SYN).filter(k=>ids.some(id=>CARDS[id].s.includes(k))); // only symbols on this player's cards
 return`<div class="cpf">${sy.length?`<div class="cpr">${sy.map(k=>`<button class="cpb${PF.s.has(k)?' on':''}" title="${SYN[k].n}" onclick="pfTog('s','${k}')"><img src="ui/syn/${k}.svg" alt=""><span>${SYN[k].n}</span></button>`).join('')}</div>`:''}
 <div class="cpr">${Object.keys(PF_TY).map(k=>`<button class="cpb ty${PF.y.has(k)?' on':''}" style="--tc:${PF_TC[k]}" onclick="pfTog('y','${k}')"><i></i><span>${PF_TY[k]}</span></button>`).join('')}${PF.s.size||PF.y.size?'<button class="cpb clr" onclick="pfTog()">Clear filters</button>':''}</div></div>`}
const pfGrid=(p,ids)=>{const sh=pfShown(ids);return ids.length&&!sh.length?'<div class="none">No card has all of these.</div>':cardsGrid(p,sh)};
function pfTog(g,k){if(g)PF[g].has(k)?PF[g].delete(k):PF[g].add(k);else PF={s:new Set(),y:new Set()};
 const sc=document.querySelector('.pv')?.scrollTop;if(PFV)PFV();const e=document.querySelector('.pv');if(e&&sc)e.scrollTop=sc}
function showPlayed(keep){if(!G||!G.ps.length)return;if(!keep)PF={s:new Set(),y:new Set()};PFV=()=>showPlayed(1);const p=G.ps[ME],ids=[...p.tab.filter(id=>CARDS[id].y!='A'),...(p.ev||[])];modal(`<div class="pv" style="--c:${PC[ME]}"><div class="pvh"><div><h2>Your played cards</h2><small>${ids.length} cards</small></div><button style="margin-left:auto" onclick="closeModal()">Close</button></div>${pfBar(ids)}${pfGrid(p,ids)}</div>`);dismiss()}
/* ---------- CARDS PAGE (Settings → Cards): every card in the game, with filter buttons for synergies and card types ---------- */
let CF={s:new Set(),y:new Set()};
function cardsPage(){$('#set').hidden=true;const P0={c:{n:''}},TY={B:'Build',A:'Active',E:'Event'},TC={B:'#4CBB17',A:'#0047AB',E:'#FF5F1F'};
 const list=CARDS.filter(cd=>(!CF.y.size||CF.y.has(cd.y))&&[...CF.s].every(k=>cd.s.includes(k)));
 modal(`<div class="cpg"><div class="cph"><h2>Cards <small>${list.length} of ${CARDS.length}</small></h2><button onclick="closeModal()">Close</button></div>
 <div class="cpf"><div class="cpr">${Object.keys(SYN).map(k=>`<button class="cpb${CF.s.has(k)?' on':''}" title="${SYN[k].n}" onclick="cfTog('s','${k}')"><img src="ui/syn/${k}.svg" alt=""><span>${SYN[k].n}</span></button>`).join('')}</div>
 <div class="cpr">${Object.keys(TY).map(k=>`<button class="cpb ty${CF.y.has(k)?' on':''}" style="--tc:${TC[k]}" onclick="cfTog('y','${k}')"><i></i><span>${TY[k]}</span></button>`).join('')}${CF.s.size||CF.y.size?'<button class="cpb clr" onclick="CF={s:new Set(),y:new Set()};cardsPage()">Clear filters</button>':''}</div></div>
 <div class="pcg">${list.length?list.map(cd=>`<div class="pcw">${cardHTML(cd,P0)}</div>`).join(''):'<div class="none">No card has all of these.</div>'}</div></div>`);dismiss()}
function cfTog(g,k){CF[g].has(k)?CF[g].delete(k):CF[g].add(k);const sc=document.querySelector('.cpg')?.scrollTop;cardsPage();const e=document.querySelector('.cpg');if(e&&sc)e.scrollTop=sc}
/* ---------- CREDITS PAGE (Settings → Credits) ---------- */
function creditsPage(){$('#set').hidden=true;
 modal(`<div class="crd"><h2><img src="ui/logo-icon.png" alt="" onerror="this.outerHTML=LOGO">Credits</h2>
 <p>Made by a 20-year-old CS student from Finland<span class="fi" aria-hidden="true"></span></p>
 <p class="crs">Second Spring is my first website game.</p>
 <p class="crt">Thanks for playing!</p>
 <div class="crm"><small>For business inquiries or just to say hi:</small><a href="mailto:dev@secondspring.fi">dev@secondspring.fi</a></div>
 <button class="pri" onclick="closeModal()">Close</button></div>`);dismiss()}
/* player profile order: the most recently played card first, whatever its type. Cards with no recorded order (older saves) go last */
const newestFirst=p=>{const po=p.po||[],at=id=>po.lastIndexOf(id);return[...p.tab,...(p.ev||[])].map((id,k)=>[id,k]).sort((a,b)=>at(b[0])-at(a[0])||a[1]-b[1]).map(x=>x[0])};
function viewPlayer(i,keep){if(!G||!G.ps[i])return;const p=G.ps[i];if(!keep)PF={s:new Set(),y:new Set()};PFV=()=>viewPlayer(i,1);
 modal(`<div class="pv" style="--c:${PC[p.i]}"><div class="pvh">${mono(p.c)}<div><h2>${p.c.n}</h2></div>${symHTML(p.i,26)}<span class="vp cvp" title="Victory points">${WREATH}<b>${score(p)}</b></span><button onclick="closeModal()">Close</button></div><div class="pvtop"><div class="pvcorp">${corpCardHTML(p.c,p.ci,true)}</div><div class="pvr">${Object.keys(R).map(k=>`<div class="r" style="--c:${RCOL[k]}">${resIcon(k)}<span>${p.res[k]}</span><i>+${k=='cr'?p.tr+p.pr.cr:p.pr[k]}</i></div>`).join('')}</div></div>${(ids=>`<h3>Played cards · ${ids.length}</h3>${pfBar(ids)}${pfGrid(p,ids)}`)(newestFirst(p))}</div>`);dismiss()}
const STDRES={Seeds:'se',Biochar:'bc',Cr:'cr'};
function stdLabel(l){const m=l.match(/^(\d+) (\w+) → (.*)$/);if(!m||!STDRES[m[2]])return l;return`<span class="sn">${m[1]}</span>${resIcon(STDRES[m[2]])}<span class="sa">→</span><span>${m[3]}</span>`}
/* size of your Active cards: the 2 deck columns (+10 px gap) fill the space between the board's hexes and the right edge,
   but never smaller than before (13.8) and never taller than one row (h). 84 = the right margin of #tab, 24 = gap to the board.
   #cells = the drawn hexes (the #bd box is wider than the hexes, so it would waste space) */
function tabU(h){const bd=($('#cells')||$('#bd')).getBoundingClientRect(),free=(innerWidth-bd.right)/UIS-84-24; // /UIS: the Active cards are zoomed by the auto scale
 const u=Math.max(TABMIN,Math.min(22,(free-10)/20,h/14.6));if(!TABLET)return u;
 const tf=(innerWidth-16-8-bd.right)/.85; // TABLET: the real free width (Active cards sit 16px from the right edge and have zoom .85)
 return Math.max(TABMIN,Math.min(u*1.44,(tf-10)/20))} // TABLET: 1.44 × the computer formula (20% bigger, twice), if they fit
const TABMIN=TABLET?9:13.8; // TABLET: Active cards may get smaller on a tablet (tap one to see it big)
function tabFits(){const t=$('#tab').getBoundingClientRect(),g=$('#gen').getBoundingClientRect(),l=$('#log').getBoundingClientRect();
 return!t.height||(t.bottom<=g.top-8&&t.top>=l.bottom+8&&t.left>=($('#cells')||$('#bd')).getBoundingClientRect().right+8)} // also stay clear of the board
function render(){autoKeep();renderUI();share();oppPlays();animPlays()}
function renderUI(){if(!G||G.phase!=='play'||!G.ps.length)return;const p=G.ps[ME],b=busy();
 const sgm=(n,t)=>Array.from({length:t},(_,i)=>`<i class="${i<n?'on':i==n?'nxt':''}"></i>`).join(''),
 ck='<svg class="ck" viewBox="0 0 14 14"><circle cx="7" cy="7" r="7" fill="#b9de8c"/><path d="M3.8 7.3l2.2 2.2 4.2-4.6" stroke="#14260f" stroke-width="1.8" fill="none" stroke-linecap="round" stroke-linejoin="round"/></svg>',
 arc=(c,ic,nm,tip,v,u,g,lit,t,nx,done)=>{let lv='';for(let i=0;i<t;i++){const d=180+(i+.5)*180/t,a=d*Math.PI/180;lv+=`<g class="glf${i<lit?' on':''}${i===nx?' nx':''}" transform="translate(${(85+68*Math.cos(a)).toFixed(1)} ${(88+68*Math.sin(a)).toFixed(1)}) rotate(${(d+90).toFixed(1)})"><polygon class="l1" points="0,-7.5 -4.6,0 0,7.5"/><polygon class="l2" points="0,-7.5 4.6,0 0,7.5"/></g>`}
  return`<div class="ga ${c}${done?' done':''}" title="${tip}"><svg viewBox="0 0 170 104" aria-hidden="true"><path class="rim" d="M12 92 A73 73 0 0 1 158 92"/>${lv}<path class="dn" d="M22 92 A63 63 0 0 1 148 92"/></svg><div class="gac"><div class="gar"><span class="gai">${ic}</span><b class="gav">${v}${u?`<small>${u}</small>`:''}</b>${done?ck:''}</div><span class="tn">${nm}</span><span class="gag">${g}</span></div></div>`};
 $('#top').innerHTML=arc('k-co',CO2SVG,'CO₂ in the air','Lower CO₂ to 0',G.t.co,'T','empties to 0',G.t.co,14,G.t.co-1,G.t.co<=0)+arc('k-so',LEAF,'Soil','Raise Soil to 14%',G.t.so,'%','goal 14%',G.t.so,14,G.t.so,G.t.so>=14)+arc('k-we',DROP,'Wetlands','Place 9 wetlands',G.t.we,'','goal 9',G.t.we,9,G.t.we,G.t.we>=9);
 $('#pn').textContent='0'+G.ps.length;
 const cs=$('#corps');if(cs.querySelectorAll(':scope>.co').length!=G.ps.length)cs.innerHTML=G.ps.map(()=>'<div class="co"><span class="coin"></span></div>').join('')+'<div id="mycorp" title="Your corporation"></div>';
 const mc=$('#mycorp');if(mc&&mc.dataset.ci!=String(p.ci)){mc.dataset.ci=p.ci;mc.innerHTML=corpCardHTML(p.c,p.ci,true)}
 requestAnimationFrame(fitCorp);setTimeout(fitCorp,400);
 const st=G.over?null:order()[0].i; // who starts this generation: they get the first player seal
 G.ps.forEach((x,i)=>{const e=cs.children[i],on=!G.over&&G.cur===x.i;
  e.className=`co${x.i===ME?' me':''}${G.cur===x.i?' act':''}${on?' out':''}`;e.style.cssText=`--c:${PC[x.i]};--h:${x.c.h}`;e.title=x.c.d;e.onclick=()=>viewPlayer(x.i);
  e.firstElementChild.innerHTML=`${mono(x.c,1)}<span class="nm"><b>${x.bot?(x.name?esc(x.name)+' (bot)':'Bot '+x.i):esc(x.name||myName())}</b>${x.i!==ME&&G.cur===x.i?'<i>playing…</i>':''}</span><span class="vp cvp" title="Victory points">${WREATH}<b>${score(x)}</b></span><small class="sub">${symHTML(x.i,13)}${x.c.n}</small>`;
  /* first player seal: sits on the slip of whoever starts the generation and moves on each generation, like a dealer button.
     It is its own element next to the slip's content, so it is only created when it arrives and keeps turning between renders */
  let fs=e.querySelector(':scope>.fps');
  if(x.i===st&&!fs){fs=document.createElement('span');fs.className='fps arrive';fs.setAttribute('role','img');fs.innerHTML=SEAL_MARK;e.append(fs)}
  else if(x.i!==st&&fs){fs.remove();fs=null}
  if(fs){fs.title=`Starts generation ${G.gen}`;fs.setAttribute('aria-label',fs.title)}});
 /* resource bar: Seeds and Biochar carry their standard project; Salvage and Rare mineral show what they pay for */
 const EQ='<svg class="eq" viewBox="0 0 16 14" aria-hidden="true"><path d="M1 2.5H15L13.6 5.5H2.4Z" fill="#d3efab"/><path d="M1 2.5H8V5.5H2.4Z" fill="#f2fbe4"/><path d="M1 8.5H15L13.6 11.5H2.4Z" fill="#9fcf68"/><path d="M1 8.5H8V11.5H2.4Z" fill="#d3efab"/></svg>';
 const RX={sa:`<em class="rx" title="1 Salvage pays 2 Credits toward Industry cards"><b>2</b><img src="resources/credits.png" alt="Cr">${EQ}<img src="ui/syn/industry.svg" alt="Industry"></em>`,
  re:`<em class="rx" title="1 Rare mineral pays 3 Credits toward Engine cards"><b>3</b><img src="resources/credits.png" alt="Cr">${EQ}<img src="ui/syn/engine.svg" alt="Engine"></em>`,
  fc:`<em class="rx fcx" title="At the end of each generation, every Fusion Cell you have turns into ${p.c.fcbc||1} Biochar"><img src="resources/${RFILE.fc}.png" alt="Fusion Cell"><svg class="ar" viewBox="0 0 14 12" aria-hidden="true"><path d="M1 4.5H8V1.5L13 6L8 10.5V7.5H1Z" fill="currentColor"/></svg><b>${p.c.fcbc||1}</b><img src="resources/${RFILE.bc}.png" alt="Biochar"><small>end of gen</small></em>`,
  se:`<button class="rp${!b&&STD.f.ok(p)?' rdy':''}" ${!b&&STD.f.ok(p)?'':'disabled'} onclick="std('f')" title="Standard project: 8 Seeds → place a Forest"><b>8</b><img src="resources/${RFILE.se}.png" alt="Seeds"><svg class="ar" viewBox="0 0 14 12" aria-hidden="true"><path d="M1 4.5H8V1.5L13 6L8 10.5V7.5H1Z" fill="currentColor"/></svg><img class="tile" src="tile-art/forest.png" alt="Forest"></button>`,
  bc:`<button class="rp${!b&&STD.so.ok(p)?' rdy':''}" ${!b&&STD.so.ok(p)?'':'disabled'} onclick="std('so')" title="Standard project: 8 Biochar → raise Soil by 1"><b>8</b><img src="resources/${RFILE.bc}.png" alt="Biochar"><svg class="ar" viewBox="0 0 14 12" aria-hidden="true"><path d="M1 4.5H8V1.5L13 6L8 10.5V7.5H1Z" fill="currentColor"/></svg><b>+1</b><img src="ui/track-soil.svg" alt="Soil"></button>`};
 $('#res').innerHTML=Object.keys(R).map(k=>`<div class="r${RX[k]?' rxr':''}" style="--c:${RCOL[k]}">${resIcon(k)}<span>${p.res[k]}</span><i>+${k=='cr'?p.tr+p.pr.cr:p.pr[k]}</i>${RX[k]||''}</div>`).join('');
 $('#std').innerHTML='';
 genUpdate(b);
 $('#deck').innerHTML=`<div class="pile">${G.deck.length?Array.from({length:Math.min(5,Math.ceil(G.deck.length/6))},()=>`<div class="cb">${CBACK}</div>`).join(''):'<div class="cb empty"></div>'}</div><small>${G.deck.length} cards left</small>`;
 const pl=p.tab.filter(id=>CARDS[id].y!='A').length+(p.ev||[]).length;
 $('#played').innerHTML=`<div class="pile">${pl?Array.from({length:Math.min(4,pl)},()=>'<div class="cb pl"><b>Played</b></div>').join('').replace(/<b>Played<\/b><\/div>$/,'<b>Played</b><span class="pn">'+pl+'</span></div>'):'<div class="cb empty"></div>'}</div><small>${pl} played</small>`;
 $('#log').innerHTML=G.log.join('<br>');
 const a=$('#ask'),p0=G.pend[0];a.hidden=!G.pend.length||!myTurn();a.innerHTML=!G.pend.length?'':typeof p0=='string'?`Place: ${LN[p0]} · glowing hexes are the best spots, any outlined hex works${UNDO?'<button class="undo" onclick="undo()">Undo</button>':''}`
  :p0.dc?(p0.ex?`Discard ${p0.alt?`1 ${SYN[p0.alt].n} card or ${p0.dc} cards`:`${p0.dc} card${p0.dc>1?'s':''}`} from your hand<button class="undo" onclick="compostUI()">Choose cards</button>`:`Compost: choose up to ${p0.dc} cards from your hand, ${p0.v} ${R[p0.r]} each<button class="undo" onclick="compostUI()">Choose cards</button>`)
  :p0.rv=='J'||p0.rv=='N'?`${p0.rv=='J'?'Steal a random card from':'Make a rival discard a random card:'} · choose the rival:${G.ps.filter(x=>x&&x.i!==ME).map(x=>`<button class="undo" onclick="uiRival(${x.i})">${esc(pname(x))} · ${x.hand.length}</button>`).join('')}`
  :`${{Q:'Steal up to',X:'A rival loses up to',Z:'A rival loses'}[p0.rv]} ${p0.n} ${R[p0.r]}${p0.rv=='Z'?' production':''} · choose the rival:${G.ps.filter(x=>x&&x.i!==ME).map(x=>`<button class="undo" onclick="uiRival(${x.i})">${esc(pname(x))}</button>`).join('')}`;
 if(p0&&p0.dc&&myTurn()&&document.querySelector('#modal').hidden)compostUI(); // Compost Heap opens its card picker
 if(G.cur===ME&&LASTCUR!==undefined&&LASTCUR!==ME&&myTurn())sfx('turn');LASTCUR=G.cur;
 /* your Active cards: 4 decks in a 2×2 square; each deck stacks like the old single pile (top card first). Order comes from LAY */
 layoutFix(p);const AH=(Math.max(300,innerHeight/UIS-380)-10)/2, // 2 rows of decks share the height the old pile had
 drawTab=TU=>{const CW=Math.round(TU*10),SH2=TU*14.6, // TU = card size unit
 deck=(acts,n)=>{const k=acts.length,off=k>1?Math.max(TABLET?24:40,Math.min(84,(AH-SH2)/(k-1))):0;
  return`<div class="stk${k?'':' empty'}" data-deck="${n}" data-off="${Math.round(off)}" style="width:${CW}px;height:${Math.round(SH2+(k?k-1:0)*off)}px">${acts.map((id,j)=>{const cd=CARDS[id],ha=!!aparse(id),used=ha&&p.used.includes(id),dis=!ha||used||b||!canAct(p,id);return`<div class="stkw" data-id="${id}" style="--u:${TU}px;top:${Math.round(j*off)}px;z-index:${k-j};--off:${Math.round(off)}px">${cardHTML(cd,p,{used,no:ha&&dis&&!used,tok:p.tok[id]})}<button class="hit${j?'':' full'}" ${dis?'disabled':''} onclick="uiAct(${id})" title="${cd.n}"></button></div>`}).join('')}</div>`};
 $('#tab').innerHTML=LAY.d.some(d=>d.length)?`<div class="decks" style="--tw:${CW}px">${LAY.d.map(deck).join('')}</div>`:''};
 /* start as big as the free space right of the board allows, then shrink step by step (never below 13.8)
    until the decks stay clear of the game log above and the generation wheel below */
 let TU=tabU(AH);drawTab(TU);while(TU>TABMIN&&!tabFits()){TU=Math.max(TABMIN,TU-.5);drawTab(TU)}
 const hn=p.hand.length,avail=Math.min((innerWidth*.9-40)/UIS,1060),hm=hn>1?Math.min(8,(avail-hn*172.5)/(hn-1)):0,mid=(hn-1)/2,tilt=Math.min(3.4,22/Math.max(hn,1));
 $('#hand').oncontextmenu=cycleSort;$('#hand').innerHTML=`<div class="hh" onclick="tgh()">${hn} CARDS · ${TABLET?'TAP TO OPEN':'HOVER TO REVEAL'}</div>${TABLET?'<button class="hsort" onclick="event.stopPropagation();cycleSort(event)">Sort</button>':''}<div class="cs">${handOrder(p).map((i,j)=>{const id=p.hand[i],cd=CARDS[id],ok=!b&&canPlay(p,cd),d=j-mid;return`<div class="pcw" data-hi="${id}" style="--u:17.25px;margin-left:${j?hm:0}px" onclick="uiPlay(${i},this)">${cardHTML(cd,p,{no:!ok,need:!b&&!pay(p,cd,0),st:`--r:${(d*tilt).toFixed(1)}deg;--y:${Math.round(d*d*1.4)}px`})}</div>`}).join('')}</div>`;
 G.cells.forEach(drawCell);mark();
 if(p.draft&&p.draft.length&&!G.over&&!p.bot&&!preNow()&&!document.querySelector('#modal:not([hidden]) .drf')&&(myTurn()||$('#modal').hidden))draftUI()} // the draft opens for everyone at once; outside your turn it waits until no other window is open
/* the first player seal (design A1): sun rays around a sprout, the same look as the Next generation seal */
const SEAL_MARK='<svg viewBox="0 0 40 40" aria-hidden="true"><circle cx="21" cy="22" r="18" fill="#0e1c1961"/><g class="fp-rays"><polygon points="20.00,1.00 22.54,7.25 17.46,7.25" fill="#f3ecd8"/><polygon points="27.27,2.45 27.22,9.19 22.54,7.25" fill="#cbbd97"/><polygon points="33.44,6.56 30.81,12.78 27.22,9.19" fill="#f3ecd8"/><polygon points="37.55,12.73 32.75,17.46 30.81,12.78" fill="#cbbd97"/><polygon points="39.00,20.00 32.75,22.54 32.75,17.46" fill="#f3ecd8"/><polygon points="37.55,27.27 30.81,27.22 32.75,22.54" fill="#cbbd97"/><polygon points="33.44,33.44 27.22,30.81 30.81,27.22" fill="#f3ecd8"/><polygon points="27.27,37.55 22.54,32.75 27.22,30.81" fill="#cbbd97"/><polygon points="20.00,39.00 17.46,32.75 22.54,32.75" fill="#f3ecd8"/><polygon points="12.73,37.55 12.78,30.81 17.46,32.75" fill="#cbbd97"/><polygon points="6.56,33.44 9.19,27.22 12.78,30.81" fill="#f3ecd8"/><polygon points="2.45,27.27 7.25,22.54 9.19,27.22" fill="#cbbd97"/><polygon points="1.00,20.00 7.25,17.46 7.25,22.54" fill="#f3ecd8"/><polygon points="2.45,12.73 9.19,12.78 7.25,17.46" fill="#cbbd97"/><polygon points="6.56,6.56 12.78,9.19 9.19,12.78" fill="#f3ecd8"/><polygon points="12.73,2.45 17.46,7.25 12.78,9.19" fill="#cbbd97"/></g><circle cx="20" cy="20" r="13.6" fill="#244a3e"/><path d="M10.4 29.6A13.6 13.6 0 0 1 29.6 10.4" fill="none" stroke="#6aa88c" stroke-width="1.4"/><circle cx="20" cy="20" r="11.6" fill="#1b372f"/><circle cx="20" cy="20" r="9" fill="none" stroke="#b9de8c" stroke-width="1.1" stroke-opacity=".55"/><g class="fp-spr"><polygon points="19.4,27 20.6,27 20.6,21 19.4,21" fill="#8cc152"/><polygon points="20,22 12.6,16.2 17.2,16.6" fill="#d3efab"/><polygon points="20,22 15.4,21.6 12.6,16.2" fill="#9fcf68"/><polygon points="20,21.4 22.2,16 28.6,13.8" fill="#d3efab"/><polygon points="20,21.4 28.6,13.8 26.2,19.8" fill="#9fcf68"/></g></svg>';
/* your corporation card fills the space between the player panels and the deck (hidden if there is too little room) */
function fitCorp(){const mc=$('#mycorp'),dk=$('#deck');if(!mc||!dk)return;mc.style.setProperty('--cu','0px');
 const r=mc.getBoundingClientRect(),u=Math.min(.6875,(dk.getBoundingClientRect().top-r.top-16)/360/UIS, // /UIS: the card sits inside the zoomed player panels
 
  TABLET?Math.min(.6,(($('#cells')||$('#bd')).getBoundingClientRect().left-r.left-12)/480):9); // TABLET: a bit smaller than on a computer (max .6), and never over the board
 mc.classList.toggle('tight',u<(TABLET?.35:.42));mc.style.setProperty('--cu',Math.max(u,0)+'px')}
addEventListener('resize',()=>requestAnimationFrame(fitCorp));
/* the picture keeps half of the card; on cards with a lot of effects the flavour line shrinks to one line or hides */
function fitCds(){document.querySelectorAll('.pc .cds:not([data-fit])').forEach(d=>{const b=d.parentNode;if(!b.offsetParent||!b.clientHeight)return;d.dataset.fit=1;
 if(d.offsetHeight>b.clientHeight-2){d.classList.add('one');if(d.offsetHeight>b.clientHeight-2)d.classList.replace('one','off')}})}
new MutationObserver(()=>requestAnimationFrame(fitCds)).observe(document.body,{childList:true,subtree:true});
function deckAnim(n){const pile=document.querySelector('#deck .pile');if(!pile||!(n>0))return;const r=pile.getBoundingClientRect(),tx=innerWidth/2,ty=innerHeight-80;
 pile.animate([{transform:'translateY(0)'},{transform:'translateY(-5px)'},{transform:'translateY(0)'}],{duration:240,iterations:Math.min(n,5)});
 for(let i=0;i<n;i++){const d=document.createElement('div');d.className='cb fly';d.innerHTML=CBACK;d.style.left=r.left+'px';d.style.top=r.top+'px';document.body.appendChild(d);
  const dx=tx-r.left-53+(i-(n-1)/2)*44,dy=ty-r.top-74;
  d.animate([{transform:'translate(0,0) rotate(0deg)',opacity:1},{transform:`translate(${dx*.55}px,${dy*.55-70}px) rotate(${(i-n/2)*7}deg)`,opacity:1,offset:.55},{transform:`translate(${dx}px,${dy}px) rotate(0deg) scale(.9)`,opacity:0}],{duration:700,delay:i*140,easing:'cubic-bezier(.3,.7,.3,1)',fill:'backwards'}).onfinish=()=>d.remove()}}
/* ---------- GENERATION WHEEL + NEXT GENERATION SEAL (bottom right) ---------- */
const HOLD_MS=489; // how long the seal must be held down, in milliseconds, before the next generation starts
const WHEEL_SVG=`<svg width="128" height="128" viewBox="0 0 128 128" aria-hidden="true"><circle cx="64" cy="64" r="63.6" fill="#0c1814"/><circle cx="64" cy="64" r="60.2" fill="#13271f"/><polygon points="57.31,0.35 70.69,0.35 70.29,4.13 57.71,4.13" fill="#cdc4ae"/><polygon points="70.69,0.35 83.78,3.13 82.6,6.75 70.29,4.13" fill="#cdc4ae"/><polygon points="83.78,3.13 96,8.57 94.1,11.87 82.6,6.75" fill="#cdc4ae"/><polygon points="96,8.57 106.82,16.44 104.28,19.26 94.1,11.87" fill="#cdc4ae"/><polygon points="106.82,16.44 115.78,26.38 112.7,28.62 104.28,19.26" fill="#a39a88"/><polygon points="115.78,26.38 122.47,37.97 119,39.51 112.7,28.62" fill="#a39a88"/><polygon points="122.47,37.97 126.6,50.69 122.88,51.48 119,39.51" fill="#a39a88"/><polygon points="126.6,50.69 128,64 124.2,64 122.88,51.48" fill="#7b7262"/><polygon points="128,64 126.6,77.31 122.88,76.52 124.2,64" fill="#7b7262"/><polygon points="126.6,77.31 122.47,90.03 119,88.49 122.88,76.52" fill="#7b7262"/><polygon points="122.47,90.03 115.78,101.62 112.7,99.38 119,88.49" fill="#7b7262"/><polygon points="115.78,101.62 106.82,111.56 104.28,108.74 112.7,99.38" fill="#7b7262"/><polygon points="106.82,111.56 96,119.43 94.1,116.13 104.28,108.74" fill="#7b7262"/><polygon points="96,119.43 83.78,124.87 82.6,121.25 94.1,116.13" fill="#7b7262"/><polygon points="83.78,124.87 70.69,127.65 70.29,123.87 82.6,121.25" fill="#7b7262"/><polygon points="70.69,127.65 57.31,127.65 57.71,123.87 70.29,123.87" fill="#7b7262"/><polygon points="57.31,127.65 44.22,124.87 45.4,121.25 57.71,123.87" fill="#7b7262"/><polygon points="44.22,124.87 32,119.43 33.9,116.13 45.4,121.25" fill="#7b7262"/><polygon points="32,119.43 21.18,111.56 23.72,108.74 33.9,116.13" fill="#7b7262"/><polygon points="21.18,111.56 12.22,101.62 15.3,99.38 23.72,108.74" fill="#a39a88"/><polygon points="12.22,101.62 5.53,90.03 9,88.49 15.3,99.38" fill="#a39a88"/><polygon points="5.53,90.03 1.4,77.31 5.12,76.52 9,88.49" fill="#a39a88"/><polygon points="1.4,77.31 0,64 3.8,64 5.12,76.52" fill="#cdc4ae"/><polygon points="0,64 1.4,50.69 5.12,51.48 3.8,64" fill="#cdc4ae"/><polygon points="1.4,50.69 5.53,37.97 9,39.51 5.12,51.48" fill="#cdc4ae"/><polygon points="5.53,37.97 12.22,26.38 15.3,28.62 9,39.51" fill="#cdc4ae"/><polygon points="12.22,26.38 21.18,16.44 23.72,19.26 15.3,28.62" fill="#cdc4ae"/><polygon points="21.18,16.44 32,8.57 33.9,11.87 23.72,19.26" fill="#cdc4ae"/><polygon points="32,8.57 44.22,3.13 45.4,6.75 33.9,11.87" fill="#cdc4ae"/><polygon points="44.22,3.13 57.31,0.35 57.71,4.13 45.4,6.75" fill="#cdc4ae"/><circle cx="64" cy="64" r="40.4" fill="#0a1613"/><path class="slot s-c" data-k="1" d="M47.57 6.71 A59.6 59.6 0 0 1 80.43 6.71 L76.18 21.51 A44.2 44.2 0 0 0 51.82 21.51 Z"/><path class="slot s-u" data-k="2" d="M72.29 4.98 A59.6 59.6 0 0 1 102.31 18.34 L92.41 30.14 A44.2 44.2 0 0 0 70.15 20.23 Z"/><path class="slot s-u" data-k="3" d="M95.58 13.46 A59.6 59.6 0 0 1 117.57 37.87 L103.73 44.62 A44.2 44.2 0 0 0 87.42 26.52 Z"/><path class="slot s-u" data-k="4" d="M113.41 30.67 A59.6 59.6 0 0 1 123.56 61.92 L108.17 62.46 A44.2 44.2 0 0 0 100.64 39.28 Z"/><path class="slot s-u" data-k="5" d="M122.69 53.65 A59.6 59.6 0 0 1 119.26 86.33 L104.98 80.56 A44.2 44.2 0 0 0 107.53 56.32 Z"/><path class="slot s-u" data-k="6" d="M121.83 78.42 A59.6 59.6 0 0 1 105.4 106.87 L94.7 95.79 A44.2 44.2 0 0 0 106.89 74.69 Z"/><path class="slot s-u" data-k="7" d="M110.97 100.69 A59.6 59.6 0 0 1 84.38 120.01 L79.12 105.53 A44.2 44.2 0 0 0 98.83 91.21 Z"/><path class="slot s-u" data-k="8" d="M91.98 116.62 A59.6 59.6 0 0 1 59.84 123.45 L60.92 108.09 A44.2 44.2 0 0 0 84.75 103.03 Z"/><path class="slot s-u" data-k="9" d="M68.16 123.45 A59.6 59.6 0 0 1 36.02 116.62 L43.25 103.03 A44.2 44.2 0 0 0 67.08 108.09 Z"/><path class="slot s-u" data-k="10" d="M43.62 120.01 A59.6 59.6 0 0 1 17.03 100.69 L29.17 91.21 A44.2 44.2 0 0 0 48.88 105.53 Z"/><path class="slot s-u" data-k="11" d="M22.6 106.87 A59.6 59.6 0 0 1 6.17 78.42 L21.11 74.69 A44.2 44.2 0 0 0 33.3 95.79 Z"/><path class="slot s-u" data-k="12" d="M8.74 86.33 A59.6 59.6 0 0 1 5.31 53.65 L20.47 56.32 A44.2 44.2 0 0 0 23.02 80.56 Z"/><path class="slot s-u" data-k="13" d="M4.44 61.92 A59.6 59.6 0 0 1 14.59 30.67 L27.36 39.28 A44.2 44.2 0 0 0 19.83 62.46 Z"/><path class="slot s-u" data-k="14" d="M10.43 37.87 A59.6 59.6 0 0 1 32.42 13.46 L40.58 26.52 A44.2 44.2 0 0 0 24.27 44.62 Z"/><path class="slot s-u" data-k="15" d="M25.69 18.34 A59.6 59.6 0 0 1 55.71 4.98 L57.85 20.23 A44.2 44.2 0 0 0 35.59 30.14 Z"/><g class="lf s-c" data-k="1" style="transform-origin:56.52px 16.79px"><g class="gu"><polygon points="56.52,16.79 61.98,16.44 60.96,14.05" fill="#496555"/><polygon points="61.98,16.44 66.7,12.47 60.96,14.05" fill="#496555"/><polygon points="56.52,16.79 60.96,14.05 59.95,11.65" fill="#678771"/><polygon points="60.96,14.05 66.7,12.47 59.95,11.65" fill="#678771"/></g><g class="gp"><polygon points="51.89,18.79 64.65,17.2 62.91,11.77" fill="#4f8446"/><polygon points="64.65,17.2 78.39,10.29 62.91,11.77" fill="#4f8446"/><polygon points="51.89,18.79 62.91,11.77 61.17,6.35" fill="#bfe08c"/><polygon points="62.91,11.77 78.39,10.29 61.17,6.35" fill="#bfe08c"/></g><g class="gc"><polygon points="51.32,19.78 65.4,17.89 63.25,11.54" fill="#86b45d"/><polygon points="65.4,17.89 80.55,9.87 63.25,11.54" fill="#86b45d"/><polygon points="51.32,19.78 63.25,11.54 61.1,5.2" fill="#eaf8c4"/><polygon points="63.25,11.54 80.55,9.87 61.1,5.2" fill="#eaf8c4"/></g></g><g class="lf s-u" data-k="2" style="transform-origin:76.37px 17.83px"><g class="gu"><polygon points="76.37,17.83 81.5,19.73 81.54,17.13" fill="#496555"/><polygon points="81.5,19.73 87.43,18.02 81.54,17.13" fill="#496555"/><polygon points="76.37,17.83 81.54,17.13 81.59,14.53" fill="#678771"/><polygon points="81.54,17.13 87.43,18.02 81.59,14.53" fill="#678771"/></g><g class="gp"><polygon points="71.32,17.78 83.63,21.51 84.24,15.84" fill="#4f8446"/><polygon points="83.63,21.51 98.99,20.79 84.24,15.84" fill="#4f8446"/><polygon points="71.32,17.78 84.24,15.84 84.86,10.18" fill="#bfe08c"/><polygon points="84.24,15.84 98.99,20.79 84.86,10.18" fill="#bfe08c"/></g><g class="gc"><polygon points="70.4,18.45 84.04,22.44 84.65,15.77" fill="#86b45d"/><polygon points="84.04,22.44 101.13,21.28 84.65,15.77" fill="#86b45d"/><polygon points="70.4,18.45 84.65,15.77 85.27,9.1" fill="#eaf8c4"/><polygon points="84.65,15.77 101.13,21.28 85.27,9.1" fill="#eaf8c4"/></g></g><g class="lf s-u" data-k="3" style="transform-origin:94.08px 26.85px"><g class="gu"><polygon points="94.08,26.85 97.99,30.67 99.09,28.32" fill="#5c7b67"/><polygon points="97.99,30.67 104.1,31.53 99.09,28.32" fill="#496555"/><polygon points="94.08,26.85 99.09,28.32 100.19,25.96" fill="#678771"/><polygon points="99.09,28.32 104.1,31.53 100.19,25.96" fill="#5c7b67"/></g><g class="gp"><polygon points="89.49,24.75 99.21,33.17 102.08,28.24" fill="#8cbc5e"/><polygon points="99.21,33.17 113.54,38.76 102.08,28.24" fill="#4f8446"/><polygon points="89.49,24.75 102.08,28.24 104.95,23.32" fill="#bfe08c"/><polygon points="102.08,28.24 113.54,38.76 104.95,23.32" fill="#8cbc5e"/></g><g class="gc"><polygon points="88.38,24.99 99.21,34.19 102.48,28.34" fill="#c3e68e"/><polygon points="99.21,34.19 115.3,40.08 102.48,28.34" fill="#86b45d"/><polygon points="88.38,24.99 102.48,28.34 105.76,22.5" fill="#eaf8c4"/><polygon points="102.48,28.34 115.3,40.08 105.76,22.5" fill="#c3e68e"/></g></g><g class="lf s-u" data-k="4" style="transform-origin:106.59px 42.3px"><g class="gu"><polygon points="106.59,42.3 108.61,47.38 110.57,45.68" fill="#5c7b67"/><polygon points="108.61,47.38 113.84,50.64 110.57,45.68" fill="#496555"/><polygon points="106.59,42.3 110.57,45.68 112.53,43.97" fill="#678771"/><polygon points="110.57,45.68 113.84,50.64 112.53,43.97" fill="#496555"/></g><g class="gp"><polygon points="103.25,38.51 108.71,50.15 113.33,46.82" fill="#8cbc5e"/><polygon points="108.71,50.15 119.52,61.09 113.33,46.82" fill="#8cbc5e"/><polygon points="103.25,38.51 113.33,46.82 117.96,43.49" fill="#bfe08c"/><polygon points="113.33,46.82 119.52,61.09 117.96,43.49" fill="#4f8446"/></g><g class="gc"><polygon points="102.14,38.28 108.29,51.08 113.66,47.08" fill="#c3e68e"/><polygon points="108.29,51.08 120.59,63.01 113.66,47.08" fill="#c3e68e"/><polygon points="102.14,38.28 113.66,47.08 119.03,43.07" fill="#eaf8c4"/><polygon points="113.66,47.08 120.59,63.01 119.03,43.07" fill="#86b45d"/></g></g><g class="lf s-u" data-k="5" style="transform-origin:111.73px 61.5px"><g class="gu"><polygon points="111.73,61.5 111.51,66.96 114,66.2" fill="#678771"/><polygon points="111.51,66.96 114.96,72.07 114,66.2" fill="#5c7b67"/><polygon points="111.73,61.5 114,66.2 116.48,65.44" fill="#5c7b67"/><polygon points="114,66.2 114.96,72.07 116.48,65.44" fill="#496555"/></g><g class="gp"><polygon points="110.22,56.68 110.47,69.53 116.05,68.37" fill="#bfe08c"/><polygon points="110.47,69.53 115.91,83.93 116.05,68.37" fill="#8cbc5e"/><polygon points="110.22,56.68 116.05,68.37 121.63,67.21" fill="#8cbc5e"/><polygon points="116.05,68.37 115.91,83.93 121.63,67.21" fill="#4f8446"/></g><g class="gc"><polygon points="109.3,56.01 109.71,70.21 116.25,68.74" fill="#eaf8c4"/><polygon points="109.71,70.21 116.1,86.12 116.25,68.74" fill="#c3e68e"/><polygon points="109.3,56.01 116.25,68.74 122.78,67.26" fill="#c3e68e"/><polygon points="116.25,68.74 116.1,86.12 122.78,67.26" fill="#86b45d"/></g></g><g class="lf s-u" data-k="6" style="transform-origin:108.63px 81.13px"><g class="gu"><polygon points="108.63,81.13 106.2,86.03 108.78,86.35" fill="#678771"/><polygon points="106.2,86.03 107.28,92.1 108.78,86.35" fill="#678771"/><polygon points="108.63,81.13 108.78,86.35 111.36,86.66" fill="#5c7b67"/><polygon points="108.78,86.35 107.28,92.1 111.36,86.66" fill="#496555"/></g><g class="gp"><polygon points="109.21,76.11 104.2,87.96 109.78,89.17" fill="#bfe08c"/><polygon points="104.2,87.96 103.32,103.32 109.78,89.17" fill="#bfe08c"/><polygon points="109.21,76.11 109.78,89.17 115.35,90.37" fill="#8cbc5e"/><polygon points="109.78,89.17 103.32,103.32 115.35,90.37" fill="#4f8446"/></g><g class="gc"><polygon points="108.63,75.13 103.23,88.27 109.81,89.58" fill="#eaf8c4"/><polygon points="103.23,88.27 102.6,105.39 109.81,89.58" fill="#eaf8c4"/><polygon points="108.63,75.13 109.81,89.58 116.38,90.89" fill="#c3e68e"/><polygon points="109.81,89.58 102.6,105.39 116.38,90.89" fill="#86b45d"/></g></g><g class="lf s-u" data-k="7" style="transform-origin:97.8px 97.8px"><g class="gu"><polygon points="97.8,97.8 93.59,101.29 95.82,102.63" fill="#678771"/><polygon points="93.59,101.29 92.1,107.28 95.82,102.63" fill="#678771"/><polygon points="97.8,97.8 95.82,102.63 98.05,103.97" fill="#496555"/><polygon points="95.82,102.63 92.1,107.28 98.05,103.97" fill="#496555"/></g><g class="gp"><polygon points="100.37,93.45 90.98,102.24 95.58,105.61" fill="#bfe08c"/><polygon points="90.98,102.24 83.93,115.91 95.58,105.61" fill="#bfe08c"/><polygon points="100.37,93.45 95.58,105.61 100.18,108.98" fill="#4f8446"/><polygon points="95.58,105.61 83.93,115.91 100.18,108.98" fill="#4f8446"/></g><g class="gc"><polygon points="100.25,92.32 89.97,102.13 95.44,106" fill="#eaf8c4"/><polygon points="89.97,102.13 82.43,117.52 95.44,106" fill="#eaf8c4"/><polygon points="100.25,92.32 95.44,106 100.91,109.87" fill="#86b45d"/><polygon points="95.44,106 82.43,117.52 100.91,109.87" fill="#86b45d"/></g></g><g class="lf s-u" data-k="8" style="transform-origin:81.13px 108.63px"><g class="gu"><polygon points="81.13,108.63 75.87,110.1 77.36,112.23" fill="#678771"/><polygon points="75.87,110.1 72.07,114.96 77.36,112.23" fill="#678771"/><polygon points="81.13,108.63 77.36,112.23 78.85,114.36" fill="#496555"/><polygon points="77.36,112.23 72.07,114.96 78.85,114.36" fill="#496555"/></g><g class="gp"><polygon points="85.25,105.7 73.1,109.91 75.93,114.86" fill="#bfe08c"/><polygon points="73.1,109.91 61.09,119.52 75.93,114.86" fill="#bfe08c"/><polygon points="85.25,105.7 75.93,114.86 78.76,119.8" fill="#4f8446"/><polygon points="75.93,114.86 61.09,119.52 78.76,119.8" fill="#4f8446"/></g><g class="gc"><polygon points="85.6,104.62 72.22,109.4 75.64,115.16" fill="#eaf8c4"/><polygon points="72.22,109.4 59.07,120.38 75.64,115.16" fill="#eaf8c4"/><polygon points="85.6,104.62 75.64,115.16 79.06,120.91" fill="#86b45d"/><polygon points="75.64,115.16 59.07,120.38 79.06,120.91" fill="#86b45d"/></g></g><g class="lf s-u" data-k="9" style="transform-origin:61.5px 111.73px"><g class="gu"><polygon points="61.5,111.73 56.09,110.94 56.59,113.49" fill="#678771"/><polygon points="56.09,110.94 50.64,113.84 56.59,113.49" fill="#678771"/><polygon points="61.5,111.73 56.59,113.49 57.08,116.04" fill="#496555"/><polygon points="56.59,113.49 50.64,113.84 57.08,116.04" fill="#496555"/></g><g class="gp"><polygon points="66.45,110.74 53.64,109.64 54.21,115.31" fill="#bfe08c"/><polygon points="53.64,109.64 38.76,113.54 54.21,115.31" fill="#bfe08c"/><polygon points="66.45,110.74 54.21,115.31 54.79,120.98" fill="#4f8446"/><polygon points="54.21,115.31 38.76,113.54 54.79,120.98" fill="#4f8446"/></g><g class="gc"><polygon points="67.21,109.89 53.04,108.81 53.83,115.47" fill="#eaf8c4"/><polygon points="53.04,108.81 36.56,113.5 53.83,115.47" fill="#eaf8c4"/><polygon points="67.21,109.89 53.83,115.47 54.61,122.12" fill="#86b45d"/><polygon points="53.83,115.47 36.56,113.5 54.61,122.12" fill="#86b45d"/></g></g><g class="lf s-u" data-k="10" style="transform-origin:42.3px 106.59px"><g class="gu"><polygon points="42.3,106.59 37.68,103.66 37.1,106.2" fill="#678771"/><polygon points="37.68,103.66 31.53,104.1 37.1,106.2" fill="#678771"/><polygon points="42.3,106.59 37.1,106.2 36.51,108.73" fill="#496555"/><polygon points="37.1,106.2 31.53,104.1 36.51,108.73" fill="#5c7b67"/></g><g class="gp"><polygon points="47.23,107.69 35.97,101.48 34.19,106.89" fill="#bfe08c"/><polygon points="35.97,101.48 20.79,98.99 34.19,106.89" fill="#bfe08c"/><polygon points="47.23,107.69 34.19,106.89 32.41,112.31" fill="#4f8446"/><polygon points="34.19,106.89 20.79,98.99 32.41,112.31" fill="#8cbc5e"/></g><g class="gc"><polygon points="48.27,107.23 35.76,100.48 33.77,106.88" fill="#eaf8c4"/><polygon points="35.76,100.48 18.8,98.06 33.77,106.88" fill="#eaf8c4"/><polygon points="48.27,107.23 33.77,106.88 31.78,113.28" fill="#86b45d"/><polygon points="33.77,106.88 18.8,98.06 31.78,113.28" fill="#c3e68e"/></g></g><g class="lf s-u" data-k="11" style="transform-origin:26.85px 94.08px"><g class="gu"><polygon points="26.85,94.08 23.82,89.53 22.26,91.61" fill="#5c7b67"/><polygon points="23.82,89.53 18.02,87.43 22.26,91.61" fill="#678771"/><polygon points="26.85,94.08 22.26,91.61 20.69,93.68" fill="#496555"/><polygon points="22.26,91.61 18.02,87.43 20.69,93.68" fill="#5c7b67"/></g><g class="gp"><polygon points="30.91,97.09 23.15,86.84 19.32,91.06" fill="#8cbc5e"/><polygon points="23.15,86.84 10.29,78.39 19.32,91.06" fill="#bfe08c"/><polygon points="30.91,97.09 19.32,91.06 15.49,95.28" fill="#4f8446"/><polygon points="19.32,91.06 10.29,78.39 15.49,95.28" fill="#8cbc5e"/></g><g class="gc"><polygon points="32.05,97.09 23.37,85.84 18.95,90.88" fill="#c3e68e"/><polygon points="23.37,85.84 8.85,76.73 18.95,90.88" fill="#eaf8c4"/><polygon points="32.05,97.09 18.95,90.88 14.53,95.91" fill="#86b45d"/><polygon points="18.95,90.88 8.85,76.73 14.53,95.91" fill="#c3e68e"/></g></g><g class="lf s-u" data-k="12" style="transform-origin:17.83px 76.37px"><g class="gu"><polygon points="17.83,76.37 16.91,70.98 14.64,72.24" fill="#496555"/><polygon points="16.91,70.98 12.47,66.7 14.64,72.24" fill="#5c7b67"/><polygon points="17.83,76.37 14.64,72.24 12.37,73.5" fill="#496555"/><polygon points="14.64,72.24 12.47,66.7 12.37,73.5" fill="#678771"/></g><g class="gp"><polygon points="20.31,80.77 17.39,68.25 12.17,70.55" fill="#4f8446"/><polygon points="17.39,68.25 9.08,55.3 12.17,70.55" fill="#8cbc5e"/><polygon points="20.31,80.77 12.17,70.55 6.96,72.85" fill="#4f8446"/><polygon points="12.17,70.55 9.08,55.3 6.96,72.85" fill="#bfe08c"/></g><g class="gc"><polygon points="21.35,81.23 17.99,67.43 11.91,70.23" fill="#86b45d"/><polygon points="17.99,67.43 8.44,53.2 11.91,70.23" fill="#c3e68e"/><polygon points="21.35,81.23 11.91,70.23 5.82,73.03" fill="#86b45d"/><polygon points="11.91,70.23 8.44,53.2 5.82,73.03" fill="#eaf8c4"/></g></g><g class="lf s-u" data-k="13" style="transform-origin:16.79px 56.52px"><g class="gu"><polygon points="16.79,56.52 18.14,51.23 15.55,51.45" fill="#496555"/><polygon points="18.14,51.23 15.83,45.51 15.55,51.45" fill="#5c7b67"/><polygon points="16.79,56.52 15.55,51.45 12.96,51.68" fill="#5c7b67"/><polygon points="15.55,51.45 15.83,45.51 12.96,51.68" fill="#678771"/></g><g class="gp"><polygon points="17.26,61.55 19.69,48.92 13.99,48.9" fill="#4f8446"/><polygon points="19.69,48.92 17.37,33.72 13.99,48.9" fill="#4f8446"/><polygon points="17.26,61.55 13.99,48.9 8.29,48.88" fill="#8cbc5e"/><polygon points="13.99,48.9 17.37,33.72 8.29,48.88" fill="#bfe08c"/></g><g class="gc"><polygon points="18.03,62.39 20.58,48.42 13.88,48.5" fill="#86b45d"/><polygon points="20.58,48.42 17.64,31.54 13.88,48.5" fill="#86b45d"/><polygon points="18.03,62.39 13.88,48.5 7.18,48.59" fill="#c3e68e"/><polygon points="13.88,48.5 17.64,31.54 7.18,48.59" fill="#eaf8c4"/></g></g><g class="lf s-u" data-k="14" style="transform-origin:23.91px 37.97px"><g class="gu"><polygon points="23.91,37.97 27.3,33.68 24.85,32.83" fill="#496555"/><polygon points="27.3,33.68 27.51,27.51 24.85,32.83" fill="#496555"/><polygon points="23.91,37.97 24.85,32.83 22.39,31.99" fill="#678771"/><polygon points="24.85,32.83 27.51,27.51 22.39,31.99" fill="#678771"/></g><g class="gp"><polygon points="22.3,42.75 29.66,32.21 24.46,29.87" fill="#4f8446"/><polygon points="29.66,32.21 33.72,17.37 24.46,29.87" fill="#4f8446"/><polygon points="22.3,42.75 24.46,29.87 19.26,27.53" fill="#bfe08c"/><polygon points="24.46,29.87 33.72,17.37 19.26,27.53" fill="#bfe08c"/></g><g class="gc"><polygon points="22.66,43.83 30.67,32.1 24.51,29.46" fill="#86b45d"/><polygon points="30.67,32.1 34.85,15.48 24.51,29.46" fill="#86b45d"/><polygon points="22.66,43.83 24.51,29.46 18.36,26.81" fill="#eaf8c4"/><polygon points="24.51,29.46 34.85,15.48 18.36,26.81" fill="#eaf8c4"/></g></g><g class="lf s-u" data-k="15" style="transform-origin:37.97px 23.91px"><g class="gu"><polygon points="37.97,23.91 42.81,21.38 40.91,19.6" fill="#496555"/><polygon points="42.81,21.38 45.51,15.83 40.91,19.6" fill="#496555"/><polygon points="37.97,23.91 40.91,19.6 39.01,17.83" fill="#678771"/><polygon points="40.91,19.6 45.51,15.83 39.01,17.83" fill="#678771"/></g><g class="gp"><polygon points="34.55,27.63 45.56,20.98 41.76,16.73" fill="#4f8446"/><polygon points="45.56,20.98 55.3,9.08 41.76,16.73" fill="#4f8446"/><polygon points="34.55,27.63 41.76,16.73 37.96,12.48" fill="#bfe08c"/><polygon points="41.76,16.73 55.3,9.08 37.96,12.48" fill="#bfe08c"/></g><g class="gc"><polygon points="34.43,28.76 46.52,21.3 41.98,16.38" fill="#86b45d"/><polygon points="46.52,21.3 57.1,7.82 41.98,16.38" fill="#86b45d"/><polygon points="34.43,28.76 41.98,16.38 37.43,11.46" fill="#eaf8c4"/><polygon points="41.98,16.38 57.1,7.82 37.43,11.46" fill="#eaf8c4"/></g></g><circle class="gring" cx="64" cy="64" r="40.9"/><path id="arc8" d="M36.28 49.26 A31.4 31.4 0 0 1 91.72 49.26" fill="none"/><text class="lab"><textPath href="#arc8" startOffset="50%" text-anchor="middle">GENERATION</textPath></text><text class="wnm" x="64" y="76.6" text-anchor="middle"><tspan class="d1 lz">0</tspan><tspan class="d2">1</tspan></text><text class="of" x="64" y="95" text-anchor="middle"><tspan class="ofw">of</tspan> <tspan class="of15">15</tspan></text></svg>`;
const SEAL_HTML=`<svg class="under" viewBox="0 0 164 152" aria-hidden="true" focusable="false"><circle class="ring-o" cx="82" cy="64" r="64"/><polygon class="ring-o" points="0,118 164,118 157,131 164,144 0,144 7,131"/><circle class="ring-i" cx="82" cy="64" r="64"/><polygon class="ring-i" points="0,118 164,118 157,131 164,144 0,144 7,131"/><circle class="shd" cx="85" cy="68" r="62.6"/><polygon class="shd" points="3,122 167,122 160,135 167,148 3,148 10,135"/></svg><svg class="rib" viewBox="0 0 164 31" aria-hidden="true" focusable="false"><polygon class="rb-u" points="0,26 164,26 157,17 164,29 0,29 7,17"/><polygon class="rb" points="0,0 164,0 157,13 164,26 0,26 7,13"/><polygon class="rb-hl" points="0,0 164,0 164,1.6 0,1.6"/><g transform="scale(1.18)"><path class="orn" d="M12.5 14.5A6 6 0 0 1 18.5 8.5A6 6 0 0 1 12.5 14.5Z"/><path class="orn" d="M120.5 14.5A6 6 0 0 0 126.5 8.5A6 6 0 0 0 120.5 14.5Z"/></g></svg><svg class="seal" viewBox="0 0 148 112" aria-hidden="true" focusable="false">
<g class="rays"><polygon class="r1" points="74.00,1.50 66.68,11.22 74.00,11.70"/><polygon class="r2" points="74.00,1.50 74.00,11.70 81.32,11.22"/><polygon class="r1" points="90.26,8.74 81.32,11.22 87.89,14.46"/><polygon class="r3" points="90.26,8.74 87.89,14.46 94.83,16.82"/><polygon class="r1" points="106.88,15.12 94.83,16.82 99.67,22.33"/><polygon class="r3" points="106.88,15.12 99.67,22.33 105.18,27.17"/><polygon class="r1" points="113.26,31.74 105.18,27.17 107.54,34.11"/><polygon class="r3" points="113.26,31.74 107.54,34.11 110.78,40.68"/><polygon class="r1" points="120.50,48.00 110.78,40.68 110.30,48.00"/><polygon class="r3" points="120.50,48.00 110.30,48.00 110.78,55.32"/><polygon class="r2" points="113.26,64.26 110.78,55.32 107.54,61.89"/><polygon class="r3" points="113.26,64.26 107.54,61.89 105.18,68.83"/><polygon class="r2" points="106.88,80.88 105.18,68.83 99.67,73.67"/><polygon class="r3" points="106.88,80.88 99.67,73.67 94.83,79.18"/><polygon class="r3" points="90.26,87.26 94.83,79.18 87.89,81.54"/><polygon class="r2" points="90.26,87.26 87.89,81.54 81.32,84.78"/><polygon class="r3" points="74.00,94.50 81.32,84.78 74.00,84.30"/><polygon class="r2" points="74.00,94.50 74.00,84.30 66.68,84.78"/><polygon class="r3" points="57.74,87.26 66.68,84.78 60.11,81.54"/><polygon class="r1" points="57.74,87.26 60.11,81.54 53.17,79.18"/><polygon class="r3" points="41.12,80.88 53.17,79.18 48.33,73.67"/><polygon class="r1" points="41.12,80.88 48.33,73.67 42.82,68.83"/><polygon class="r3" points="34.74,64.26 42.82,68.83 40.46,61.89"/><polygon class="r1" points="34.74,64.26 40.46,61.89 37.22,55.32"/><polygon class="r3" points="27.50,48.00 37.22,55.32 37.70,48.00"/><polygon class="r1" points="27.50,48.00 37.70,48.00 37.22,40.68"/><polygon class="r2" points="34.74,31.74 37.22,40.68 40.46,34.11"/><polygon class="r1" points="34.74,31.74 40.46,34.11 42.82,27.17"/><polygon class="r1" points="41.12,15.12 42.82,27.17 48.33,22.33"/><polygon class="r1" points="41.12,15.12 48.33,22.33 53.17,16.82"/><polygon class="r1" points="57.74,8.74 53.17,16.82 60.11,14.46"/><polygon class="r2" points="57.74,8.74 60.11,14.46 66.68,11.22"/></g>
<circle class="disc-o" cx="74" cy="48" r="37.5"/>
<path class="bez-l" d="M48.54,73.46A36.0 36.0 0 0 1 99.46,22.54"/><path class="bez-d" d="M99.46,22.54A36.0 36.0 0 0 1 48.54,73.46"/>
<circle class="disc" cx="74" cy="48" r="34.1"/>
<circle class="track" cx="74" cy="48" r="28.5"/>
<path class="spin" d="M53.85,27.85A28.5 28.5 0 0 1 94.15,68.15A28.5 28.5 0 0 1 53.85,27.85" pathLength="360"/>
<path class="fill" d="M53.85,27.85A28.5 28.5 0 0 1 94.15,68.15A28.5 28.5 0 0 1 53.85,27.85" pathLength="360"/>
<g class="head"><g transform="translate(74 19.5)"><polygon class="hd1" points="-4,-6 7,0 -4,0"/><polygon class="hd2" points="-4,6 7,0 -4,0"/></g></g>
<circle class="core" cx="74" cy="48" r="21.5"/>
<path class="core-d" d="M58.80,63.20A21.5 21.5 0 0 1 89.20,32.80"/>
<g class="sprout">
 <polygon class="s-stem1" points="72.6,61 74,61 74,50 72.6,50"/><polygon class="s-stem2" points="74,61 75.4,61 75.4,50 74,50"/>
 <polygon class="s-l1" points="74,51 59.5,40.5 68.5,41.5"/><polygon class="s-l2" points="74,51 65,50.5 59.5,40.5"/>
 <polygon class="s-l1" points="74,50 78,40 90.5,35.5"/><polygon class="s-l2" points="74,50 90.5,35.5 86,47"/>
</g>
<g class="hexg"><polygon class="x-t" points="-8,-3 -4,-9 4,-9 8,-3 4,3 -4,3" transform="translate(74 46)"/><polygon class="x-l" points="-8,-3 -4,3 -4,8 -8,2" transform="translate(74 46)"/><polygon class="x-f" points="-4,3 4,3 4,8 -4,8" transform="translate(74 46)"/><polygon class="x-r" points="4,3 8,-3 8,2 4,8" transform="translate(74 46)"/></g>
</svg><span class="lbl ready">Next generation</span><span class="lbl wait">Rivals playing…</span><span class="lbl tile">Place your tile first</span>`;
let HOLD=null;
function wheelSet(r,n){if(+r.dataset.n===n)return;const first=!r.dataset.n;r.dataset.n=n;r.setAttribute('aria-label','Generation '+n+' of 15');r.title='Generation '+n+' of 15';r.classList.toggle('fin',n===15);
 r.querySelectorAll('[data-k]').forEach(el=>{const k=+el.dataset.k;el.classList.remove('s-p','s-c','s-u');el.classList.add(k<n?'s-p':k===n?'s-c':'s-u')});
 const d1=r.querySelector('.d1'),d2=r.querySelector('.d2');d1.textContent=n<10?'0':String(Math.floor(n/10));d1.classList.toggle('lz',n<10);d2.textContent=n%10;
 if(!first){r.classList.remove('tick');void r.getBoundingClientRect();r.classList.add('tick')}}
function holdPaint(b,p){b.querySelector('.fill').style.strokeDasharray=`${45+315*p} 360`;b.querySelector('.head').style.transform=`rotate(${315*p}deg)`;b.querySelector('.rays').style.transform=`rotate(${22.5*p}deg)`}
function holdClear(b){['.fill','.head','.rays'].forEach(s=>{const e=b.querySelector(s);e.style.strokeDasharray=e.style.transform=''})}
function holdStop(){if(!HOLD)return;cancelAnimationFrame(HOLD.raf);const b=HOLD.b;HOLD=null;b.classList.remove('holding');holdClear(b)}
function holdStart(b){if(HOLD||b.disabled)return;HOLD={b,t0:performance.now(),raf:0};b.classList.add('holding');
 const step=now=>{if(!HOLD||!HOLD.b.isConnected||HOLD.b.disabled)return holdStop();const p=Math.min(1,(now-HOLD.t0)/HOLD_MS);holdPaint(HOLD.b,p);
  if(p>=1){const x=HOLD.b;HOLD=null;x.classList.remove('holding');nextGen();return}HOLD.raf=requestAnimationFrame(step)};
 HOLD.raf=requestAnimationFrame(step)}
function genUpdate(b){const g=$('#gen');
 if(!g.firstElementChild)g.innerHTML=`<div class="wh" role="img">${WHEEL_SVG}</div><button class="sl" type="button" data-state="ready" title="Hold to start the next generation">${SEAL_HTML}</button>`;
 wheelSet(g.querySelector('.wh'),G.gen);
 const sl=g.querySelector('.sl');sl.dataset.state=!myTurn()?'wait':G.pend.length?'tile':'ready';sl.disabled=!!b;
 sl.querySelector('.lbl.ready').textContent=NET?'End turn':'Next generation';sl.querySelector('.lbl.tile').textContent=G.pend.length&&typeof G.pend[0]!='string'?(G.pend[0].dc?'Choose cards first':'Choose a rival first'):'Place your tile first';sl.title=NET?'Hold to end your turn':'Hold to start the next generation';
 if(b)holdStop();else if(!HOLD)holdClear(sl)}
document.addEventListener('pointerdown',e=>{const b=e.target.closest&&e.target.closest('#gen .sl');if(!b||e.button||b.disabled)return;e.preventDefault();try{b.setPointerCapture(e.pointerId)}catch(_){}holdStart(b)});
['pointerup','pointercancel'].forEach(t=>document.addEventListener(t,holdStop));
/* TABLET: swipe up anywhere to open your hand, swipe down to hide it. Sideways moves on the hand still rearrange the cards */
let SWIPE=null;
/* the swipe can start anywhere on the game screen, except where a move already means something else:
   rearranging Active cards (#tab), holding the seal (#gen), the settings panel (#set) and any open window (#modal) */
const swipeOk=t=>TABLET&&G&&G.phase==='play'&&$('#modal').hidden&&t.closest&&!t.closest('#tab,#gen,#set,#modal,#lob,input');
document.addEventListener('pointerdown',e=>{SWIPE=swipeOk(e.target)?{x:e.clientX,y:e.clientY}:null},true);
/* TABLET: a tap on the board drops the hand down (the tap still reaches the board, so it can also place a tile) */
document.addEventListener('click',e=>{if(TABLET&&e.target.closest&&e.target.closest('#bd'))$('#hand').classList.remove('open')});
document.addEventListener('pointerup',e=>{const s=SWIPE;SWIPE=null;if(!s)return;const dx=e.clientX-s.x,dy=e.clientY-s.y;if(Math.abs(dy)<40||Math.abs(dy)<Math.abs(dx))return;
 $('#hand').classList.toggle('open',dy<0);NOCLICK=true;setTimeout(()=>NOCLICK=false,0)},true); // a swipe never opens or plays a card
document.addEventListener('pointercancel',()=>{SWIPE=null},true);
/* DRAG TO REARRANGE your Active decks and your hand (pointer events). A press only becomes a drag after moving 6 px,
   so a normal click still uses the card. After a drag, the click the browser sends on release is swallowed. */
let DRAG=null,NOCLICK=false;
function dropAt(d,x,y){if(d.hand){const h=$('#hand .cs');if(!h)return null;const r=h.getBoundingClientRect();if(x<r.left-60||x>r.right+60||y<r.top-60||y>r.bottom+40)return null;
  const cs=[...h.querySelectorAll('.pcw')].filter(c=>c.dataset.hi!=d.id).map(c=>c.getBoundingClientRect()),ix=cs.filter(c=>c.left+c.width/2<x).length;
  return{ix,mx:ix<cs.length?cs[ix].left-3:cs.length?cs[cs.length-1].right+1:r.left,my:r.top,mw:4,mh:r.height}}
 let best=null,bd=80;document.querySelectorAll('#tab .stk').forEach(s=>{const r=s.getBoundingClientRect(),dx=Math.max(r.left-x,0,x-r.right),dy=Math.max(r.top-y,0,y-r.bottom-120),dd=Math.hypot(dx,dy);if(dd<bd){bd=dd;best={s,r}}});
 if(!best)return null;const n=+best.s.dataset.deck,off=+best.s.dataset.off,k=LAY.d[n].filter(id=>id!==d.id).length,r=best.r;
 const ix=Math.max(0,Math.min(k,off?Math.round((y-r.top)/off):y<r.top+r.height/2?0:k));
 return{n,ix,mx:r.left,my:Math.min(r.bottom,off?r.top+ix*off:ix?r.bottom:r.top)-2,mw:r.width,mh:4}}
function dragEnd(d){if(d.c)d.c.remove();d.el.classList.remove('dragging');const m=$('#dropm');if(m)m.hidden=true}
document.addEventListener('pointerdown',e=>{if(e.button||!G||!LAY)return;const t=e.target.closest&&e.target.closest('#tab .stkw .hit,#hand .cs .pcw');if(!t)return;
 const w=t.closest('.stkw')||t;DRAG={el:w,hand:!!w.dataset.hi,id:+(w.dataset.hi||w.dataset.id),x:e.clientX,y:e.clientY,on:false}});
document.addEventListener('pointermove',e=>{const d=DRAG;if(!d||d.esc)return;
 if(!d.on){if(Math.hypot(e.clientX-d.x,e.clientY-d.y)<6)return;if(TABLET&&d.hand&&Math.abs(e.clientY-d.y)>Math.abs(e.clientX-d.x)){DRAG=null;return} // TABLET: up/down on a hand card is a swipe (below)
  d.on=true;const r=d.el.getBoundingClientRect();d.dx=d.x-r.left;d.dy=d.y-r.top;
  d.c=d.el.cloneNode(true);d.c.classList.add('dragc');d.c.style.cssText+=`;width:${r.width}px;height:${r.height}px;margin:0`;document.body.append(d.c);d.el.classList.add('dragging')}
 d.c.style.left=e.clientX-d.dx+'px';d.c.style.top=e.clientY-d.dy+'px';
 let m=$('#dropm');if(!m){m=document.createElement('div');m.id='dropm';document.body.append(m)}
 const t=dropAt(d,e.clientX,e.clientY);m.hidden=!t;if(t)m.style.cssText=`left:${t.mx}px;top:${t.my}px;width:${t.mw}px;height:${t.mh}px`});
document.addEventListener('pointerup',e=>{const d=DRAG;DRAG=null;if(!d||!d.on)return;NOCLICK=true;setTimeout(()=>NOCLICK=false,0);if(d.esc)return;dragEnd(d);
 const t=dropAt(d,e.clientX,e.clientY),p=G&&G.ps[ME];if(!t||!p)return;
 if(d.hand){const ids=handOrder(p).map(i=>p.hand[i]).filter(id=>id!==d.id);ids.splice(t.ix,0,d.id);LAY.h=ids;HSORT=3}
 else{LAY.d.forEach(a=>{const i=a.indexOf(d.id);if(i>=0)a.splice(i,1)});LAY.d[t.n].splice(t.ix,0,d.id)}
 laySave();renderUI();if(d.hand){const h=$('#hand .hh');if(h)h.textContent=`Sorted by ${HSORTS[HSORT]} · ${SORTHINT}`}});
document.addEventListener('pointercancel',()=>{if(DRAG&&DRAG.on)dragEnd(DRAG);DRAG=null});
document.addEventListener('keydown',e=>{if(e.key=='Escape'&&DRAG){if(DRAG.on){dragEnd(DRAG);DRAG.esc=true}else DRAG=null}}); // cancelled: the card goes back, release does nothing
document.addEventListener('click',e=>{if(NOCLICK){NOCLICK=false;e.stopPropagation();e.preventDefault()}},true); // a drag never uses or plays the card
document.addEventListener('dragstart',e=>{if(e.target.closest&&e.target.closest('#tab,#hand'))e.preventDefault()}); // stop the browser's own picture-dragging
document.addEventListener('keydown',e=>{const b=e.target.closest&&e.target.closest('#gen .sl');if(b&&(e.key==' '||e.key=='Enter')){e.preventDefault();if(!e.repeat)holdStart(b)}});
document.addEventListener('keyup',e=>{if(e.key==' '||e.key=='Enter')holdStop()});
window.addEventListener('blur',holdStop);

/* ---------- CORPORATION CARDS (pick screen) ---------- */
const CORP_SLICE=[8,70,34,96,52,18,60,26,84,44,0,78]; // which slice of the card picture each corporation shows (percent across the picture)
const cRes=(k,cls='cri')=>`<img class="${cls}" src="resources/${RFILE[k]}.png" alt="">`;
const cPbox=k=>`<span class="pbox" style="--rc:${RCOL[k]}">${cRes(k,'')}</span>`;
const cTile=(t,badge)=>`<span class="tile"><img src="tile-art/${t}.png" alt="">${badge?'<svg class="badge" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="10.5" fill="var(--badge-green)" stroke="var(--card-paper-light)" stroke-width="2"/><path d="M7 12.4 L10.6 16 L17.2 8.6" fill="none" stroke="var(--badge-green-ink)" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round"/></svg>':''}</span>`;
const cColon='<svg class="op colon" viewBox="0 0 14 38" aria-hidden="true"><g><path d="M7 4 L13 11 L7 18 Z" fill="var(--hue-dark)"/><path d="M7 4 L1 11 L7 18 Z" fill="var(--hue-light)"/><path d="M7 20 L13 27 L7 34 Z" fill="var(--hue-dark)"/><path d="M7 20 L1 27 L7 34 Z" fill="var(--hue-light)"/></g></svg>';
const cEq='<svg class="op eq" viewBox="0 0 16 34" aria-hidden="true"><path d="M2 11 H14 L12.5 15.5 H3.5 Z" fill="var(--hue-dark)"/><path d="M2 20 H14 L12.5 24.5 H3.5 Z" fill="var(--hue-dark)"/><path d="M2 11 H8 L7 15.5 H3.5 Z" fill="var(--hue-light)"/><path d="M2 20 H8 L7 24.5 H3.5 Z" fill="var(--hue-light)"/></svg>';
const cBio='<svg class="biocard" viewBox="0 0 30 42" aria-hidden="true"><rect x="1" y="1" width="28" height="40" rx="4.5" fill="var(--card-plate)" stroke="var(--card-outline)" stroke-width="1.6"/><path d="M1 5.5 a4.5 4.5 0 0 1 4.5 -4.5 H9 V41 H5.5 a4.5 4.5 0 0 1 -4.5 -4.5 Z" fill="var(--type-build)"/><g transform="translate(1.5 1)"><path d="M13 31 L13.8 18.5 L24 11 L26.5 12 L25 23 Z" fill="#6aa04a"/><path d="M13 31 L13.8 18.5 L24 11 L26.5 12 Z" fill="#b7dd8a"/><path d="M13 31 L17.5 22" stroke="#4c7f3a" stroke-width="1.2" stroke-linecap="round"/></g></svg>';
const cRew=(k,n)=>`<span class="rew">${cPbox(k)}<span class="n">+${n}</span></span>`;
const cSyn=k=>`<img class="cri" src="ui/syn/${k}.svg" alt="${SYN[k].n}">`;
const cCard=col=>`<svg class="biocard" viewBox="0 0 30 42" aria-hidden="true"><rect x="1" y="1" width="28" height="40" rx="4.5" fill="var(--card-plate)" stroke="var(--card-outline)" stroke-width="1.6"/><path d="M1 5.5 a4.5 4.5 0 0 1 4.5 -4.5 H9 V41 H5.5 a4.5 4.5 0 0 1 -4.5 -4.5 Z" fill="${col}"/></svg>`;
const cCost=n=>`<span class="rew"><span class="costbox"><span class="n">-${n}</span></span></span>`,cGain=(k,n)=>`<span class="rew">${cRes(k)}<span class="n">+${n}</span></span>`;
const CDIAG={'nomad-caravan-union':()=>cCard('#E8871E')+cColon+cCost(2),
 'tinker-collective':()=>cCard('#0047AB')+cColon+cCost(1),
 'northstar-cartographers':()=>`<span class="rew"><span class="n">6</span>${cCard('#8a8f86')}</span>`+cColon+`<span class="rew"><span class="n">3</span>${cCard('#4CBB17')}</span>`,
 'rubblewright-salvors':()=>cTile('ruin',1)+cColon+`<span class="rcol">${cGain('sa',4)+cGain('cr',3)}</span>`, // rewards stacked so they fit the box
 'cinderbloom-kilns':()=>cRes('fc')+cEq+`<span class="rew vi">${cRes('bc')}<span class="n">2</span></span>`,
 'hollowfen-rangers':()=>`<span class="drow">${cSyn('wildlife')+cColon+cCost(3)}</span><span class="drow">${cTile('corridor')+cColon}<span class="rew"><span class="n">+1</span><span class="wr">${WREATH}</span></span></span>`, // two rows so both effects fit the box
 'cairn-heavy-industries':()=>cTile('settlement')+cColon+cRew('sa',1),
 'lumen-institute':()=>cSyn('science')+cColon+cCost(2),
 'ironvale-foundries':()=>cSyn('industry')+cColon+cRes('sa')+cEq+`<span class="rew vi">${cRes('cr')}<span class="n">3</span></span>`,
 'kessel-engineworks':()=>cSyn('engine')+cColon+cGain('re',1),
 'loamwright-farms':()=>'<img class="cri" src="ui/track-soil.svg" alt="Soil">'+cColon+cGain('se',2),
 'brightwater-grid':()=>cSyn('power')+cColon+cGain('fc',3)};
const cNum=t=>esc(t).replace(/[+-]?\d+/g,m=>`<span class="n">${m}</span>`);
function corpCardHTML(c,ci,still){const s=slug(c.n),st=Object.entries(c.st||{}),pr=Object.entries(c.pr||{}),
 parts=[c.cr+' Cr',...st.map(([k,v])=>v+' '+R[k]),...pr.map(([k,v])=>'+'+v+' '+R[k]+' production'),...(c.cards?[c.cards+' extra cards']:[])],
 line='(Start with '+(parts.length==1?parts[0]:parts.slice(0,-1).join(', ')+' and '+parts[parts.length-1])+'.)',
 figs=`<span class="fig credits">${cRes('cr','')}<span class="n">${c.cr}</span></span>`+st.map(([k,v])=>`<span class="fig stock">${cRes(k,'')}<span class="n">${v}</span></span>`).join('')+pr.map(([k,v])=>`<span class="fig prod">${cPbox(k)}<span class="n">+${v}</span></span>`).join('')+(c.cards?`<span class="fig cards"><span class="n">+${c.cards}</span>${cCard('#8a8f86')}</span>`:'');
 return`<article class="corp-card" style="--h:${c.h};--bgx:${CORP_SLICE[ci%CORP_SLICE.length]}%${c.bg?`;--corp-bg:url(${c.bg})`:''}" ${still?`aria-label="${c.n}"`:`tabindex="0" role="button" aria-label="Choose ${c.n}" onclick="choose(${ci})" onkeydown="if(event.key=='Enter')choose(${ci})"`}>
<div class="sheet"></div><div class="band-lit"></div><div class="rules"></div>
<div class="tab"><svg viewBox="0 0 214 33" preserveAspectRatio="none" aria-hidden="true"><path d="M0 0 H214 L203.5 24.5 Q200.5 32 192 32 H22 Q13.5 32 10.5 24.5 Z" fill="var(--hue-light)" stroke="var(--card-outline)" stroke-width="1.6" stroke-linejoin="round"/><path d="M7 1.8 H207 L199 22 Q197 28.5 190 28.5 H24 Q17 28.5 15 22 Z" fill="none" stroke="rgba(255,255,255,.55)" stroke-width="1.1"/></svg><span>CORPORATION</span></div>
<div class="seal"><svg viewBox="0 0 56 56" aria-hidden="true"><path d="M54.30,28.00 L54.11,28.68 L53.57,29.34 L52.77,29.95 L51.85,30.51 L50.95,31.02 L50.22,31.52 L49.78,32.04 L49.66,32.60 L49.88,33.25 L50.36,33.99 L50.99,34.81 L51.63,35.68 L52.14,36.55 L52.38,37.36 L52.30,38.06 L51.86,38.62 L51.11,39.02 L50.14,39.28 L49.07,39.44 L48.05,39.58 L47.19,39.76 L46.57,40.06 L46.25,40.54 L46.20,41.23 L46.37,42.09 L46.64,43.09 L46.90,44.14 L47.03,45.13 L46.95,45.98 L46.60,46.60 L45.98,46.95 L45.13,47.03 L44.14,46.90 L43.09,46.64 L42.09,46.37 L41.23,46.20 L40.54,46.25 L40.06,46.57 L39.76,47.19 L39.58,48.05 L39.44,49.07 L39.28,50.14 L39.02,51.11 L38.62,51.86 L38.06,52.30 L37.36,52.38 L36.55,52.14 L35.68,51.63 L34.81,50.99 L33.99,50.36 L33.25,49.88 L32.60,49.66 L32.04,49.78 L31.52,50.22 L31.02,50.95 L30.51,51.85 L29.95,52.77 L29.34,53.57 L28.68,54.11 L28.00,54.30 L27.32,54.11 L26.66,53.57 L26.05,52.77 L25.49,51.85 L24.98,50.95 L24.48,50.22 L23.96,49.78 L23.40,49.66 L22.75,49.88 L22.01,50.36 L21.19,50.99 L20.32,51.63 L19.45,52.14 L18.64,52.38 L17.94,52.30 L17.38,51.86 L16.98,51.11 L16.72,50.14 L16.56,49.07 L16.43,48.05 L16.24,47.19 L15.94,46.57 L15.46,46.25 L14.77,46.20 L13.91,46.37 L12.91,46.64 L11.86,46.90 L10.87,47.03 L10.02,46.95 L9.40,46.60 L9.05,45.98 L8.97,45.13 L9.10,44.14 L9.36,43.09 L9.63,42.09 L9.80,41.23 L9.75,40.54 L9.43,40.06 L8.81,39.76 L7.95,39.58 L6.93,39.44 L5.86,39.28 L4.89,39.02 L4.14,38.62 L3.70,38.06 L3.62,37.36 L3.86,36.55 L4.37,35.68 L5.01,34.81 L5.64,33.99 L6.12,33.25 L6.34,32.60 L6.22,32.04 L5.78,31.52 L5.05,31.02 L4.15,30.51 L3.23,29.95 L2.43,29.34 L1.89,28.68 L1.70,28.00 L1.89,27.32 L2.43,26.66 L3.23,26.05 L4.15,25.49 L5.05,24.98 L5.78,24.48 L6.22,23.96 L6.34,23.40 L6.12,22.75 L5.64,22.01 L5.01,21.19 L4.37,20.32 L3.86,19.45 L3.62,18.64 L3.70,17.94 L4.14,17.38 L4.89,16.98 L5.86,16.72 L6.93,16.56 L7.95,16.43 L8.81,16.24 L9.43,15.94 L9.75,15.46 L9.80,14.77 L9.63,13.91 L9.36,12.91 L9.10,11.86 L8.97,10.87 L9.05,10.02 L9.40,9.40 L10.02,9.05 L10.87,8.97 L11.86,9.10 L12.91,9.36 L13.91,9.63 L14.77,9.80 L15.46,9.75 L15.94,9.43 L16.24,8.81 L16.42,7.95 L16.56,6.93 L16.72,5.86 L16.98,4.89 L17.38,4.14 L17.94,3.70 L18.64,3.62 L19.45,3.86 L20.32,4.37 L21.19,5.01 L22.01,5.64 L22.75,6.12 L23.40,6.34 L23.96,6.22 L24.48,5.78 L24.98,5.05 L25.49,4.15 L26.05,3.23 L26.66,2.43 L27.32,1.89 L28.00,1.70 L28.68,1.89 L29.34,2.43 L29.95,3.23 L30.51,4.15 L31.02,5.05 L31.52,5.78 L32.04,6.22 L32.60,6.34 L33.25,6.12 L33.99,5.64 L34.81,5.01 L35.68,4.37 L36.55,3.86 L37.36,3.62 L38.06,3.70 L38.62,4.14 L39.02,4.89 L39.28,5.86 L39.44,6.93 L39.58,7.95 L39.76,8.81 L40.06,9.43 L40.54,9.75 L41.23,9.80 L42.09,9.63 L43.09,9.36 L44.14,9.10 L45.13,8.97 L45.98,9.05 L46.60,9.40 L46.95,10.02 L47.03,10.87 L46.90,11.86 L46.64,12.91 L46.37,13.91 L46.20,14.77 L46.25,15.46 L46.57,15.94 L47.19,16.24 L48.05,16.43 L49.07,16.56 L50.14,16.72 L51.11,16.98 L51.86,17.38 L52.30,17.94 L52.38,18.64 L52.14,19.45 L51.63,20.32 L50.99,21.19 L50.36,22.01 L49.88,22.75 L49.66,23.40 L49.78,23.96 L50.22,24.48 L50.95,24.98 L51.85,25.49 L52.77,26.05 L53.57,26.66 L54.11,27.32 Z" transform="translate(1.2 1.6)" fill="var(--hue-ink)" opacity=".42"/><path d="M54.30,28.00 L54.11,28.68 L53.57,29.34 L52.77,29.95 L51.85,30.51 L50.95,31.02 L50.22,31.52 L49.78,32.04 L49.66,32.60 L49.88,33.25 L50.36,33.99 L50.99,34.81 L51.63,35.68 L52.14,36.55 L52.38,37.36 L52.30,38.06 L51.86,38.62 L51.11,39.02 L50.14,39.28 L49.07,39.44 L48.05,39.58 L47.19,39.76 L46.57,40.06 L46.25,40.54 L46.20,41.23 L46.37,42.09 L46.64,43.09 L46.90,44.14 L47.03,45.13 L46.95,45.98 L46.60,46.60 L45.98,46.95 L45.13,47.03 L44.14,46.90 L43.09,46.64 L42.09,46.37 L41.23,46.20 L40.54,46.25 L40.06,46.57 L39.76,47.19 L39.58,48.05 L39.44,49.07 L39.28,50.14 L39.02,51.11 L38.62,51.86 L38.06,52.30 L37.36,52.38 L36.55,52.14 L35.68,51.63 L34.81,50.99 L33.99,50.36 L33.25,49.88 L32.60,49.66 L32.04,49.78 L31.52,50.22 L31.02,50.95 L30.51,51.85 L29.95,52.77 L29.34,53.57 L28.68,54.11 L28.00,54.30 L27.32,54.11 L26.66,53.57 L26.05,52.77 L25.49,51.85 L24.98,50.95 L24.48,50.22 L23.96,49.78 L23.40,49.66 L22.75,49.88 L22.01,50.36 L21.19,50.99 L20.32,51.63 L19.45,52.14 L18.64,52.38 L17.94,52.30 L17.38,51.86 L16.98,51.11 L16.72,50.14 L16.56,49.07 L16.43,48.05 L16.24,47.19 L15.94,46.57 L15.46,46.25 L14.77,46.20 L13.91,46.37 L12.91,46.64 L11.86,46.90 L10.87,47.03 L10.02,46.95 L9.40,46.60 L9.05,45.98 L8.97,45.13 L9.10,44.14 L9.36,43.09 L9.63,42.09 L9.80,41.23 L9.75,40.54 L9.43,40.06 L8.81,39.76 L7.95,39.58 L6.93,39.44 L5.86,39.28 L4.89,39.02 L4.14,38.62 L3.70,38.06 L3.62,37.36 L3.86,36.55 L4.37,35.68 L5.01,34.81 L5.64,33.99 L6.12,33.25 L6.34,32.60 L6.22,32.04 L5.78,31.52 L5.05,31.02 L4.15,30.51 L3.23,29.95 L2.43,29.34 L1.89,28.68 L1.70,28.00 L1.89,27.32 L2.43,26.66 L3.23,26.05 L4.15,25.49 L5.05,24.98 L5.78,24.48 L6.22,23.96 L6.34,23.40 L6.12,22.75 L5.64,22.01 L5.01,21.19 L4.37,20.32 L3.86,19.45 L3.62,18.64 L3.70,17.94 L4.14,17.38 L4.89,16.98 L5.86,16.72 L6.93,16.56 L7.95,16.43 L8.81,16.24 L9.43,15.94 L9.75,15.46 L9.80,14.77 L9.63,13.91 L9.36,12.91 L9.10,11.86 L8.97,10.87 L9.05,10.02 L9.40,9.40 L10.02,9.05 L10.87,8.97 L11.86,9.10 L12.91,9.36 L13.91,9.63 L14.77,9.80 L15.46,9.75 L15.94,9.43 L16.24,8.81 L16.42,7.95 L16.56,6.93 L16.72,5.86 L16.98,4.89 L17.38,4.14 L17.94,3.70 L18.64,3.62 L19.45,3.86 L20.32,4.37 L21.19,5.01 L22.01,5.64 L22.75,6.12 L23.40,6.34 L23.96,6.22 L24.48,5.78 L24.98,5.05 L25.49,4.15 L26.05,3.23 L26.66,2.43 L27.32,1.89 L28.00,1.70 L28.68,1.89 L29.34,2.43 L29.95,3.23 L30.51,4.15 L31.02,5.05 L31.52,5.78 L32.04,6.22 L32.60,6.34 L33.25,6.12 L33.99,5.64 L34.81,5.01 L35.68,4.37 L36.55,3.86 L37.36,3.62 L38.06,3.70 L38.62,4.14 L39.02,4.89 L39.28,5.86 L39.44,6.93 L39.58,7.95 L39.76,8.81 L40.06,9.43 L40.54,9.75 L41.23,9.80 L42.09,9.63 L43.09,9.36 L44.14,9.10 L45.13,8.97 L45.98,9.05 L46.60,9.40 L46.95,10.02 L47.03,10.87 L46.90,11.86 L46.64,12.91 L46.37,13.91 L46.20,14.77 L46.25,15.46 L46.57,15.94 L47.19,16.24 L48.05,16.43 L49.07,16.56 L50.14,16.72 L51.11,16.98 L51.86,17.38 L52.30,17.94 L52.38,18.64 L52.14,19.45 L51.63,20.32 L50.99,21.19 L50.36,22.01 L49.88,22.75 L49.66,23.40 L49.78,23.96 L50.22,24.48 L50.95,24.98 L51.85,25.49 L52.77,26.05 L53.57,26.66 L54.11,27.32 Z" fill="var(--hue-dark)"/><path d="M9.40,46.60 L9.05,45.98 L8.97,45.13 L9.10,44.14 L9.36,43.09 L9.63,42.09 L9.80,41.23 L9.75,40.54 L9.43,40.06 L8.81,39.76 L7.95,39.58 L6.93,39.44 L5.86,39.28 L4.89,39.02 L4.14,38.62 L3.70,38.06 L3.62,37.36 L3.86,36.55 L4.37,35.68 L5.01,34.81 L5.64,33.99 L6.12,33.25 L6.34,32.60 L6.22,32.04 L5.78,31.52 L5.05,31.02 L4.15,30.51 L3.23,29.95 L2.43,29.34 L1.89,28.68 L1.70,28.00 L1.89,27.32 L2.43,26.66 L3.23,26.05 L4.15,25.49 L5.05,24.98 L5.78,24.48 L6.22,23.96 L6.34,23.40 L6.12,22.75 L5.64,22.01 L5.01,21.19 L4.37,20.32 L3.86,19.45 L3.62,18.64 L3.70,17.94 L4.14,17.38 L4.89,16.98 L5.86,16.72 L6.93,16.56 L7.95,16.43 L8.81,16.24 L9.43,15.94 L9.75,15.46 L9.80,14.77 L9.63,13.91 L9.36,12.91 L9.10,11.86 L8.97,10.87 L9.05,10.02 L9.40,9.40 L10.02,9.05 L10.87,8.97 L11.86,9.10 L12.91,9.36 L13.91,9.63 L14.77,9.80 L15.46,9.75 L15.94,9.43 L16.24,8.81 L16.42,7.95 L16.56,6.93 L16.72,5.86 L16.98,4.89 L17.38,4.14 L17.94,3.70 L18.64,3.62 L19.45,3.86 L20.32,4.37 L21.19,5.01 L22.01,5.64 L22.75,6.12 L23.40,6.34 L23.96,6.22 L24.48,5.78 L24.98,5.05 L25.49,4.15 L26.05,3.23 L26.66,2.43 L27.32,1.89 L28.00,1.70 L28.68,1.89 L29.34,2.43 L29.95,3.23 L30.51,4.15 L31.02,5.05 L31.52,5.78 L32.04,6.22 L32.60,6.34 L33.25,6.12 L33.99,5.64 L34.81,5.01 L35.68,4.37 L36.55,3.86 L37.36,3.62 L38.06,3.70 L38.62,4.14 L39.02,4.89 L39.28,5.86 L39.44,6.93 L39.58,7.95 L39.76,8.81 L40.06,9.43 L40.54,9.75 L41.23,9.80 L42.09,9.63 L43.09,9.36 L44.14,9.10 L45.13,8.97 L45.98,9.05 L46.60,9.40 Z" fill="var(--hue-mid)"/><circle cx="28" cy="28" r="19.4" fill="none" stroke="var(--hue-light)" stroke-width="1.7"/><circle cx="28" cy="28" r="16.4" fill="var(--card-paper-light)"/></svg><img class="mark" src="ui/logo-icon.png" alt=""></div>
<div class="plate"><div class="emblem"><img src="corps/${s}.png" alt="" onerror="this.remove()"></div><div class="who"><h3 class="name">${esc(c.n)}</h3></div></div>
<div class="start"><div class="figs">${figs}</div><p class="start-line">${cNum(line)}</p></div>
<section class="effect"><div class="ribbon">EFFECT</div><div class="stage"><div class="dgm">${CDIAG[s]?CDIAG[s]():''}</div></div><div class="effect-wrap"><p class="effect-line">(${cNum(c.d)})</p></div></section>
<div class="orn"><i></i><b></b><i></i></div><p class="lore">${esc(CORP_LORE[s]||'')}</p></article>`}
const CORP_LORE={'nomad-caravan-union':'Their wagons never stop for long. News, seeds and spare parts all travel at the speed of a mule.',
 'tinker-collective':'One shared workbench, forty pairs of hands. If it hums, clicks or leaks, somebody here can fix it.',
 'northstar-cartographers':'The old maps lie about everything. Northstar draws new ones, and sells the best routes first.',
 'rubblewright-salvors':'Every ruin is a locked chest. The Salvors just bring bigger hammers than everyone else.',
 'cinderbloom-kilns':'Their kilns never cool. Spent cells go in hot, and twice the char comes out.',
 'hollowfen-rangers':'They count wolves the way bankers count coins. Every open path is money well spent.',
 'cairn-heavy-industries':'They stack what the old world dropped. Every settlement starts with one heavy stone.',
 'lumen-institute':'Half school, half greenhouse, all questions. The lights in the Institute never go out.',
 'ironvale-foundries':'Ironvale weighs scrap like gold. Their furnaces turn a rusted car into a week of wages.',
 'kessel-engineworks':'Nothing leaves Kessel the way it came in. Every rebuilt engine coughs up parts for the next one.',
 'loamwright-farms':'Good soil feeds itself. Loamwright just keeps a sack ready for what it gives back.',
 'brightwater-grid':'Brightwater keeps the lights on and the batteries full. Every new line brings a crate of spare cells.'};

document.addEventListener('pointerdown',au,{once:true});
{const c=urlCode();lobby();rejoin(c)} // read the room code from the address before lobby() clears it

/* ---------- TILE ART: image files in tile-art/ (loaded now, so the board never flashes empty) ---------- */
const TILEDATA={blank:'tile-art/blank.png',forest:'tile-art/forest.png',power:'tile-art/power.png',corridor:'tile-art/corridor.png',ruin:'tile-art/ruin.png',wetland:'tile-art/wetland.png',settlement:'tile-art/settlement.png'};
Object.values(TILEDATA).forEach(u=>{new Image().src=u});
