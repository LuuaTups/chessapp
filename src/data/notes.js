// Short explanations ("why is this move played?") for key moves of the starter repertoires.
// Key: the moves up to and including the explained move, separated by spaces (SAN as chess.js writes it).
// A note applies to every line that passes through that position.

export const NOTES = {
  italian: {
    e4: 'Võtab keskvälja ja avab tee lipule ning valgeruudulisele odale.',
    'e4 e5 Nf3': 'Arendab ratsu ja ründab kohe e5 etturit, mida must peab kaitsma.',
    'e4 e5 Nf3 Nc6 Bc4': 'Oda sihib f7-ruutu, mida kaitseb ainult musta kuningas. See ongi Itaalia mängu mõte.',
    'e4 e5 Nf3 Nc6 Bc4 Bc5 c3': 'Valmistab ette d4-tõuget ja annab odale taganemistee c2 ja b3 kaudu.',
    'e4 e5 Nf3 Nc6 Bc4 Bc5 c3 Nf6 d3': 'Kaitseb e4 etturit. Rahulik d3 hoiab etturid tugevad ja väldib teravaid variante, kus tuleb palju teooriat teada.',
    'e4 e5 Nf3 Nc6 Bc4 Bc5 c3 Nf6 d3 d6 O-O': 'Kuningas varjule ja vanker lähemale keskele. Enne keskvälja avamist on hea vangerdada.',
    'e4 e5 Nf3 Nc6 Bc4 Bc5 c3 Nf6 d3 d6 O-O O-O Re1': 'Vanker toetab e4 etturit ja valmistab ette d4-tõuget.',
    'e4 e5 Nf3 Nc6 Bc4 Bc5 c3 Nf6 d3 d6 O-O O-O Re1 a6 Bb3': 'Oda taandub ise, sest ...b5 oleks seda ründanud. b3-lt sihib see endiselt f7-ruutu.',
    'e4 e5 Nf3 Nc6 Bc4 Bc5 c3 d6 d4': 'Kui must mängib passiivselt ...d6, võtad keskvälja kohe d4-ga.',
    'e4 e5 Nf3 Nc6 Bc4 Nf6 d3': 'Kahe ratsu kaitse vastu kaitseb d3 e4 etturit. Nii ei pea sa teadma teravaid Ng5 variante.',
    'e4 e5 Nf3 Nc6 Bc4 Be7 d4': 'Must mängis passiivselt, seega avad keskvälja kohe ja arendad tükid kiiresti.',
    'e4 e5 Nf3 d6 d4': 'Philidori kaitse vastu: võta keskväli kohe, sest musta tükid on passiivsed.',
    'e4 e5 Nf3 d6 d4 Nf6 dxe5': 'Võtad etturi. Pärast ...Nxe4 tuleb Qd5, mis ründab ratsut ja f7-ruutu korraga.',
    'e4 e5 Nf3 Nf6 Nxe5': 'Vene kaitse vastu võtad etturi. Pärast ...d6 vii ratsu kohe tagasi f3-le.',
    'e4 e5 Nf3 Nf6 Nxe5 d6 Nf3': 'Ratsu taandub. Ära mängi siin Nxf7, see on tuntud lõks valge jaoks.',
    'e4 c5 c3': 'Sitsiilia vastu Alapini variant: valmistab ette d4, et saada kaks etturit keskele, ilma pika teooriata.',
    'e4 c5 c3 Nf6 e5': 'Ründad ratsut ja võidad ruumi. Ratsu peab minema d5-le.',
    'e4 e6 d4': 'Prantsuse kaitse vastu võtad keskvälja kahe etturiga.',
    'e4 e6 d4 d5 e5': 'Sulged keskvälja ja saad ruumi. Musta valgeruuduline oda jääb oma etturite taha kinni.',
    'e4 e6 d4 d5 e5 c5 c3': 'Toetad d4 etturit, sest must ründab seda kohe c5-ga.',
    'e4 c6 d4': 'Caro-Kanni vastu võtad keskvälja kahe etturiga.',
    'e4 c6 d4 d5 e5': 'Sama idee nagu Prantsuse vastu: ruum keskväljal ja kindel plaan.',
    'e4 d5 exd5': 'Skandinaavia vastu võtad etturi.',
    'e4 d5 exd5 Qxd5 Nc3': 'Arendad ratsu ja ründad samal ajal lippu. Must kaotab lipuga taandudes aega.',
    'e4 d5 exd5 Qxd5 Nc3 Qa5 d4': 'Võtad keskvälja ja avad musta ruudu oda.',
    'e4 d5 exd5 Nf6 d4': 'Ära hoia d5 etturit kinni. Arenda ja võta keskväli, must võidab etturi niikuinii tagasi.',
  },
  caro: {
    'e4 c6': 'Valmistab ette ...d5. Kui valge vahetab exd5, võtad c6 etturiga tagasi ja keskväli jääb sulle.',
    'e4 c6 d4 d5': 'Vaidlustad keskvälja. Sinu ettur ründab nüüd e4 etturit.',
    'e4 c6 d4 d5 e5 Bf5': 'Oda tuleb välja enne ...e6. Kui mängiksid enne e6, jääks see oda etturite taha kinni.',
    'e4 c6 d4 d5 e5 Bf5 Nf3 e6': 'Nüüd on õige aeg e6: oda on juba väljas, d5 on kaitstud ja ruudu oda saab välja.',
    'e4 c6 d4 d5 e5 Bf5 Nf3 e6 Be2 c5': 'Löök valge d4 etturi vastu. See on mustade põhiplaan selles variandis.',
    'e4 c6 d4 d5 e5 Bf5 Nf3 e6 Be2 c5 O-O Nc6': 'Arendad ratsu ja lisad survet d4-le.',
    'e4 c6 d4 d5 e5 Bf5 Bd3 Bxd3': 'Vahetad oda ära. Valge tahtis seda vahetust, aga sul pole põhjust seda vältida.',
    'e4 c6 d4 d5 e5 Bf5 Nc3 e6 g4 Bg6': 'Oda taandub. Valge ründab sind etturitega, sina vastad keskel ...c5-ga.',
    'e4 c6 d4 d5 exd5 cxd5': 'Võtad etturiga tagasi, nii jääb sulle keskvälja ettur.',
    'e4 c6 d4 d5 exd5 cxd5 Bd3 Nc6': 'Arendad ratsu ja ründad d4 etturit.',
    'e4 c6 d4 d5 Nc3 dxe4': 'Vahetad keskvälja etturi. Nüüd saab sinu oda tempoga välja.',
    'e4 c6 d4 d5 Nc3 dxe4 Nxe4 Bf5': 'Arendad oda ja ründad e4 ratsut korraga.',
    'e4 c6 d4 d5 Nc3 dxe4 Nxe4 Bf5 Ng3 Bg6': 'Oda taandub, aga jääb heale diagonaalile.',
    'e4 c6 d4 d5 Nc3 dxe4 Nxe4 Bf5 Ng3 Bg6 Nf3 Nd7 h4 h6': 'Valge ähvardas h5-ga oda kinni püüda. h6 annab odale taganemisruudu h7.',
    'e4 c6 Nc3 d5 Nf3 Bg4': 'Seod ratsu lipu külge ja oled valmis seda oda ratsu vastu vahetama.',
    'e4 c6 Nf3 d5 Nc3 Bg4': 'Seod ratsu lipu külge, nagu kahe ratsu variandis ikka.',
    'e4 c6 Bc4 d5': 'Ründad oda kohe ja võtad keskvälja.',
  },
  qgd: {
    'd4 d5': 'Sinu ettur hoiab keskvälja ja ei lase valgel e4-ga kergelt edasi minna.',
    'd4 d5 c4 e6': 'Lettide gambiiti ei võta vastu. e6 kaitseb d5 kindlalt ja avab musta ruudu oda.',
    'd4 d5 c4 e6 Nc3 Nf6': 'Arendad ratsu ja kaitsed d5 veel kord.',
    'd4 d5 c4 e6 Nc3 Nf6 Bg5 Be7': 'Lõpetad sideme: ratsu pole enam lipu ees kinni.',
    'd4 d5 c4 e6 Nc3 Nf6 Bg5 Be7 e3 O-O': 'Kuningas varjule enne, kui keskväli avaneb.',
    'd4 d5 c4 e6 Nc3 Nf6 Bg5 Be7 e3 O-O Nf3 Nbd7': 'Ratsu toetab teist ratsut ja valmistab ette ...c5 või ...e5.',
    'd4 d5 c4 e6 Nc3 Nf6 cxd5 exd5': 'Võtad etturiga tagasi. Nii pääseb sinu valgeruuduline oda vabaks.',
    'd4 d5 Bf4 Nf6': 'Londoni süsteemi vastu sama skeem: ...Nf6, ...e6, ...Bd6 ja ...c5.',
    'd4 d5 Bf4 Nf6 e3 e6 Nf3 Bd6': 'Pakud oda vahetust. Londoni oda on valge parim tükk, seega tasub see ära vahetada.',
    'd4 d5 Bf4 Nf6 e3 e6 Nf3 Bd6 Bg3 O-O Bd3 c5': 'Löök d4 vastu. Ilma ...c5-ta jääb must passiivseks.',
    'd4 d5 Nf3 Nf6 e3 e6 Bd3 c5': 'Colle süsteemi vastu ründad keskvälja kohe c5-ga.',
    'd4 d5 Nc3 Nf6 Bg5 Nbd7': 'Toetad Nf6 ratsut. Kui valge vahetab Bxf6, võtad ratsuga tagasi ja etturistruktuur jääb terveks.',
  },
};

/** The explanation for the move that ends at `path` (array of SAN), or null. */
export function noteFor(rep, path) {
  if (!rep || !path || !path.length) return null;
  const own = rep.notes && rep.notes[path.join(' ')];
  if (own) return own;
  const table = NOTES[rep.id];
  return (table && table[path.join(' ')]) || null;
}
