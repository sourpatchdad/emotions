import type { Words } from './feelings';

// Things people say that hold no name of a feeling, and the words they may be looking for.
//
// These are written by hand from everyday speech. One phrase has several readings on purpose: "left
// alone" can be tiredness, irritation or wanting space, and only the person knows which. The search
// offers them all, the likeliest first, and picks none.
//
// docs/vocabulary.md says how a phrase is matched. In short: its words have to appear together, and
// one that starts with a "not" word ("don't want to talk", "sin energía") also allows a few words
// after that one, so "not happy" finds "I'm not really that happy".

type Phrases = readonly (readonly [phrases: string, ids: readonly string[]])[];

const en: Phrases = [
  // Irritation
  ['on my nerves, driving me nuts, under my skin, bugging me, bugs me, everything annoys me, everyone annoys me, drives me crazy, driving me crazy, driving me up the wall, drives me up the wall, no patience, not have patience, running out of patience', ['anger.annoyed', 'fear.overwhelmed', 'anger.frustrated', 'anger.impatient', 'low.drained']],
  ['snapping at, snap at, snapped at, short with everyone, lost my patience with', ['anger.annoyed', 'shame.guilty', 'fear.overwhelmed', 'low.drained', 'anger.impatient']],
  ['taking forever, takes forever', ['anger.impatient', 'disgust.bored', 'anger.annoyed']],
  ['pissed off, pissed, pissing me off, ticked off, had it with', ['anger.annoyed', 'anger.enraged', 'anger.frustrated', 'anger.resentful']],
  ['sick of, sick and tired, fed up, had enough, over it, done with', ['anger.frustrated', 'low.drained', 'anger.annoyed', 'sadness.discouraged']],
  ["can't stand", ['anger.annoyed', 'disgust.repulsed', 'anger.frustrated']],
  ['not fair', ['anger.resentful', 'sadness.hurt', 'anger.frustrated']],
  ['losing my temper, lost my temper, want to hit, want to punch, want to break something, want to scream, could scream, blew up at, yelled at my, boiling', ['anger.enraged', 'anger.frustrated', 'fear.overwhelmed']],
  ['nothing works, nothing is working, nothing goes right, keeps going wrong, keeps breaking, not getting anywhere, going in circles, back to square one', ['anger.frustrated', 'sadness.discouraged', 'fear.helpless']],
  ["won't listen, not listening, nobody listens, ignoring me, ignored me, ignores me, talks over me, not listen to me, interrupts me, interrupting me", ['anger.frustrated', 'sadness.rejected', 'sadness.hurt', 'sadness.lonely']],
  ["taken for granted, take me for granted, not appreciated, not valued, nobody notices, nobody appreciates, nobody helps, do everything myself, do everything around here, not a thank you, never says thank you, doesn't appreciate", ['anger.resentful', 'sadness.hurt', 'anger.frustrated', 'sadness.lonely']],
  ['bad mood, in a mood, bad day, rough day, hard day, awful day, rough week, bad week, worst day, crappy day, terrible day, one of those days, wrong side of the bed', ['anger.annoyed', 'low.drained', 'sadness.melancholy', 'sadness.discouraged']],

  // Wanting distance
  ["don't want to talk, don't feel like talking, don't want to see, don't want to be around, don't want to go out, avoiding people, avoiding everyone, hate people, not in the mood for people, too many people, peopled out, not answer my phone, ignoring everyone", ['low.drained', 'fear.overwhelmed', 'low.disconnected', 'anger.annoyed', 'sadness.melancholy']],
  ['left alone, leave me alone, by myself, want to be alone, need to be alone, need space, need some space, alone time, time alone, time to myself, some quiet, peace and quiet, want everyone to go away, shut the door', ['low.drained', 'fear.overwhelmed', 'anger.annoyed', 'low.disconnected']],
  ['not myself, not feel like myself, zoned out, on autopilot, in a fog, watching my life, somewhere else, not feel real', ['low.disconnected', 'low.numb', 'disgust.uncomfortable']],
  ["don't feel anything, can't feel anything, feel nothing, dead inside, empty inside, not feel much", ['low.numb', 'low.disconnected', 'sadness.hopeless', 'body.empty-feeling']],

  // Other people
  ["nobody understands, doesn't understand me, nobody gets me, nobody gets it, doesn't get me, misunderstood, not understood, not feel heard, not feel seen", ['sadness.lonely', 'anger.frustrated', 'low.disconnected', 'sadness.hurt', 'sadness.rejected']],
  ["nobody cares, doesn't care about me, nobody likes me, nobody loves me, nobody wants me, doesn't love me, doesn't like me, hates me, hate me, not wanted, not loved, not welcome, feel invisible, i am invisible, like i am not there, forgot my birthday, forgot about me, never texts back, not texted back, not text me back, not called me", ['sadness.rejected', 'sadness.lonely', 'sadness.hurt']],
  ["have nobody, nobody to talk to, nobody called, no friends, don't fit in, don't belong, not invited, didn't invite me, not included, left me out, not supported, like an outsider, everyone else is out, everyone is out, eat alone, eating alone, except me, feel like a ghost", ['sadness.lonely', 'sadness.rejected', 'sadness.hurt', 'low.disconnected']],
  ["don't want to be alone, hate being alone, tired of being alone", ['sadness.lonely', 'fear.vulnerable', 'low.disconnected']],
  ['not connected, not close, drifting apart, grown apart, feel far from', ['low.disconnected', 'sadness.lonely']],
  ['miss my, miss him, miss her, miss them, miss you, miss home, miss being, miss having', ['sadness.lonely', 'sadness.grieving', 'sadness.melancholy']],
  ['passed away, died, funeral, lost my mom, lost my mother, lost my dad, lost my father, lost my dog, lost my cat, lost my friend, first christmas without', ['sadness.grieving', 'sadness.heartbroken', 'sadness.lonely']],
  ['died laughing, dying of laughter', ['joy.playful']],
  ['broke my heart, heart is broken, broken heart, dumped me, left me for', ['sadness.heartbroken', 'sadness.hurt', 'sadness.grieving']],
  ['broke up, breaking up, divorce', ['sadness.heartbroken', 'sadness.rejected', 'sadness.lonely', 'calm.relieved']],
  ['made fun of me, said something mean, mean to me, hurt my feelings, snapped at me, yelled at me, stung', ['sadness.hurt', 'sadness.rejected', 'anger.betrayed']],
  ["lied to me, behind my back, cheated on me, broke my trust, can't trust, kept it from me", ['anger.betrayed', 'sadness.hurt', 'anger.enraged', 'fear.vulnerable']],
  ['let me down, let down, stood me up, canceled on me, fell through, hoped for more, expected better, not turn out, not work out, not get the job, not get in, got my hopes up, canceled again, forgot our', ['sadness.disappointed', 'sadness.hurt', 'sadness.discouraged', 'anger.betrayed']],

  // Thoughts that keep going
  ["can't stop thinking, keep thinking, can't switch off, can't turn off my brain, mind is racing, thoughts are racing, mind won't stop, brain won't shut up, brain won't stop, mind keeps going, over and over, replaying, replay", ['fear.worried', 'low.restless', 'fear.anxious', 'fear.overwhelmed']],
  ['about tomorrow, go wrong, worst case, dreading, dread, big day tomorrow, not looking forward', ['fear.nervous', 'fear.worried', 'fear.uncertain']],
  ["freaking out, freaked out, panicking, losing my mind, losing it, spiraling, heart won't slow down", ['fear.anxious', 'fear.overwhelmed', 'fear.scared']],
  ["don't know what will happen, don't know what is going to happen, up in the air, waiting for the results, waiting on results, waiting for news, test results, waiting on, waiting to hear", ['fear.uncertain', 'fear.worried', 'fear.anxious']],
  ["don't know what to do, don't know where to start, don't know how to", ['surprise.confused', 'fear.uncertain', 'fear.helpless', 'fear.overwhelmed']],
  ["don't know why, don't know what is wrong, don't know what i feel, don't know how i feel, don't know what i am feeling, can't explain, can't explain it, can't put my finger on it, can't put it into words, feel weird, feel strange, feels weird", ['surprise.confused', 'disgust.uncomfortable', 'fear.uncertain']],
  ["mixed feelings, part of me, of two minds, don't know how to feel", ['surprise.conflicted', 'surprise.confused', 'surprise.torn']],
  ["can't decide, can't choose, can't make up my mind, don't know which, should i", ['surprise.torn', 'surprise.hesitant', 'surprise.conflicted', 'fear.uncertain']],
  ["not sure, don't know if", ['fear.uncertain', 'surprise.hesitant', 'surprise.torn', 'surprise.confused']],
  ['not ready, second thoughts, cold feet, not dare, putting off telling', ['surprise.hesitant', 'fear.nervous', 'surprise.torn']],
  ["can't believe, not see it coming, out of nowhere, caught me off guard, not believe it, what just happened, still processing", ['surprise.shocked', 'surprise.amazed', 'surprise.confused']],
  ['not feel right, not right, something is wrong, feels wrong, feel off, seems off, gives me the creeps, bad feeling about, gut feeling, bad vibe, weird vibe, creeps me out, walking on eggshells', ['disgust.uncomfortable', 'fear.anxious', 'surprise.confused']],
  ['not comfortable', ['disgust.uncomfortable', 'fear.nervous', 'surprise.hesitant']],
  ["not calm, not relaxed, not at ease, not peaceful, can't relax, can't settle, can't sit still, can't stay still, wound up, on edge, can't stop moving, too much coffee", ['low.restless', 'fear.anxious', 'fear.nervous', 'body.hard-to-sit-still']],
  ['not safe', ['fear.scared', 'fear.vulnerable', 'fear.anxious']],

  ['head is killing me, splitting headache', ['body.furrowed-brow']],

  // Too much, or too tired
  ["can't cope, can't handle, can't deal, can't do this, can't take it, can't take this, can't take any more, can't keep up, can't keep going, falling apart, drowning in, at my limit, all at once, piling up, not have time, there is no time, and no time, have no time, not enough time, so much to do, so many things to do, too much going on, too much to do, too much on my plate, a million things, pulled in every direction, stretched thin, barely holding it together, head above water, everyone needs me, everyone wants something", ['fear.overwhelmed', 'low.exhausted', 'fear.helpless', 'low.drained']],
  ["can't sleep, no sleep, not slept, barely slept, up all night, awake all night, can't keep my eyes open, need a nap, need sleep, could sleep for, sleep for a week, keep yawning, falling asleep, dead on my feet, awake since", ['low.exhausted', 'fear.anxious', 'low.restless', 'body.heavy-eyes']],
  ["no energy, running on empty, wiped out, burnt out, burned out, need a break, need a rest, need a vacation, long day, long week, nothing left, can't get out of bed, not get out of bed, no strength", ['low.drained', 'low.exhausted', 'fear.overwhelmed', 'low.unmotivated']],
  ["can't focus, can't concentrate, can't think straight", ['low.restless', 'fear.overwhelmed', 'low.exhausted', 'surprise.confused']],
  ["don't want to do anything, don't feel like doing anything, don't feel like it, can't get started, can't bring myself, can't be bothered, putting things off, putting it off, no motivation, not motivated, through the motions, no desire, stayed in bed, staring at the wall, keep putting", ['low.unmotivated', 'low.drained', 'low.numb', 'sadness.melancholy']],
  ['not excited, not interested, not inspired, not curious', ['low.unmotivated', 'disgust.bored', 'calm.indifferent']],
  ['nothing to do, same thing every day, same old, days all blur, killing time, time is dragging', ['disgust.bored', 'low.unmotivated', 'low.restless', 'calm.indifferent']],
  ['nothing matters, no point, what is the point, giving up, give up, never get better, not get better, not hopeful, not hope, not any hope, lost hope, lost my hope, lost all hope, losing hope, not optimistic, what is the use, why bother, why even try, keep failing, not going anywhere', ['sadness.hopeless', 'sadness.discouraged', 'fear.helpless', 'low.numb']],
  ["nothing i can do, can't do anything about, out of my hands, out of my control, no control", ['fear.helpless', 'anger.frustrated', 'fear.uncertain']],

  // Sadness, and saying it is not a good day
  ["like crying, want to cry, could cry, about to cry, almost cried, cried all, cried in, cried, crying in the, teared up, going to cry, can't stop crying, close to tears, holding back tears, burst into tears", ['body.watery-eyes', 'sadness', 'fear.overwhelmed', 'sadness.hurt', 'sadness.melancholy']],
  ['happy tears, tears of joy', ['body.watery-eyes', 'joy.grateful', 'calm.relieved', 'connection.loved']],
  ['not okay, not ok, not fine, not well, not good, not great, not alright', ['fear.overwhelmed', 'low.drained', 'fear.anxious']],
  ['feel bad, feel awful, feel terrible, feel horrible', ['sadness', 'shame.guilty', 'low.drained', 'shame', 'sadness.melancholy']],
  ['feel down, i am down, been down', ['sadness', 'sadness.melancholy', 'sadness.discouraged', 'low.drained']],

  // How a person sees themselves
  ["my fault, should have, shouldn't have, wish i had, wish i hadn't, feel bad for, messed up, made a mistake, let everyone down, let them down, screwed up, screw up, blew it, shouldn't have said, wish i could take it back, owe an apology, too hard on, forgot to call", ['shame.guilty', 'disgust.ashamed', 'sadness.disappointed']],
  ["bad about myself, hate myself, mad at myself, angry at myself, can't forgive myself, not proud", ['disgust.ashamed', 'shame.guilty', 'shame.inadequate']],
  ['disappointed in myself, disappointed with myself', ['sadness.disappointed', 'shame.inadequate', 'shame.guilty']],
  ["made a fool, feel stupid, feel dumb, look stupid, laughed at me, want to hide, in front of everyone, in front of everybody, made a mess of, can't look at, said something dumb, everyone was looking", ['shame.embarrassed', 'disgust.ashamed', 'fear.insecure']],
  ["not enough, not good enough, not smart enough, can't do anything right, i don't deserve, better than me, not measure up, falling behind, a failure, a loser, not capable, everyone else has, everyone else is, everyone but me, have it together, have their life together, not cut out, not belong here, out of my league", ['shame.inadequate', 'fear.insecure', 'disgust.ashamed', 'sadness.discouraged']],
  ["what people think, what they think, judging me, judge me, staring at me, can't be myself, not confident, not trust myself, how i look, look in the mirror", ['fear.insecure', 'shame.embarrassed', 'disgust.uncomfortable', 'fear.vulnerable']],

  ['feel lost, i am lost', ['surprise.confused', 'fear.helpless', 'fear.uncertain', 'low.disconnected']],

  // Good things
  ["looking forward, can't wait, counting down", ['joy.excited', 'joy.hopeful', 'anger.impatient']],
  ['went well, worked out, turned out well, pulled it off, good news, nailed it, i did it, we did it, finally finished, finally did, passed my exam, passed my test, passed the test, passed the exam, passed my driving test, we won, team won, got promoted, got the job, got accepted, worked hard, all paid off, paid off, all by myself', ['joy.proud', 'calm.relieved', 'joy.satisfied', 'joy.excited']],
  ['slow morning, nothing to worry about, all is well, at peace, no rush, exactly where i want to be', ['joy.peaceful', 'calm.content', 'calm.comfortable', 'calm.present']],
  ['weight off, off my shoulders, off my chest, glad it is over, finally over, breathe again, got it over with, came back clear, came back negative, everything is fine, false alarm, that is done, big exhale', ['calm.relieved', 'joy.peaceful', 'joy.satisfied']],
  ["good mood, couldn't be better, having fun, had fun, laughing, goofing around, made me laugh, can't stop laughing, can't stop smiling, laughed so hard, cracking up, good day, great day, best day, beautiful day, nice day, perfect day", ['joy', 'joy.playful', 'joy.satisfied', 'calm.content']],
  ['want to learn, want to know more, want to try, new idea, so many ideas, full of ideas', ['joy.curious', 'joy.inspired', 'joy.excited']],
  ['thank god for, grateful for, appreciate my, so kind to me', ['joy.grateful', 'connection.supported', 'connection.loved']],
  ['not lost hope, not lose hope, not losing hope, not lost all hope', ['joy.hopeful', 'joy.confident']],
  ['feel better, feeling better, i am better, doing better', ['calm.relieved', 'joy.hopeful', 'calm.content']],
  ['things are looking up, going to be okay, going to be ok, getting better, light at the end', ['joy.hopeful', 'calm.relieved', 'joy.confident']],
  ['i can do this, got this', ['joy.confident', 'joy.hopeful']],
  ['good about myself', ['joy.proud', 'joy.confident', 'calm.content']],
  ['there for me, has my back, have my back, got my back, helped me, can count on, showed up for me, came through for me, checked on me, stayed with me, helped me through', ['connection.supported', 'joy.grateful', 'connection.loved']],
  ['gets me, understands me, listened to me, listens to me, feel like i can tell, could be myself', ['connection.understood', 'connection.close', 'connection.supported']],
  ['in love, crush on, love him, love her, love them, love my, love you, hugged me, hold my hand, held my hand, good to see, long talk with, with my favorite people', ['connection.loved', 'connection.close', 'joy.grateful', 'joy.excited']],
  ["don't care, doesn't matter, i don't mind, either way, not matter to me, could take it or leave it", ['calm.indifferent', 'low.numb', 'low.unmotivated']],
  ["not bad, getting by, hanging in there, nothing special, just a normal day, a normal day, ordinary day, can't complain", ['calm.okay', 'calm.content', 'calm.indifferent']],
];

const es: Phrases = [
  // Fastidio
  ['me molesta, me irrita, me fastidia, me desespera, me pone de malas, me pone de mal humor, me tiene harto, me tiene harta, pone de los nervios, ponen de los nervios, me saca de mis casillas, me cae mal, me caen mal, me saca de quicio, me sacan de quicio, me tiene frito, me tiene frita, me colma la paciencia, sin paciencia, no tengo paciencia, no me aguanto, me hartan, me revienta', ['anger.annoyed', 'fear.overwhelmed', 'anger.frustrated', 'anger.impatient']],
  ['no soporto, no aguanto, no lo aguanto, no los aguanto', ['anger.annoyed', 'anger.frustrated', 'fear.overwhelmed', 'disgust.repulsed']],
  ['le grito, les grito, le grité, les grité, me enojé con, me desquité con', ['anger.annoyed', 'shame.guilty', 'fear.overwhelmed', 'low.drained', 'anger.impatient']],
  ['harto de, harta de, me harté, estoy harto, estoy harta, hasta la coronilla, hasta el gorro, hasta las narices, hasta aquí, hasta la madre, ya basta', ['anger.frustrated', 'low.drained', 'anger.annoyed', 'sadness.discouraged']],
  ['me da coraje, me da rabia, que coraje, que rabia, me hierve la sangre, ganas de gritar, quiero gritar, ganas de romper, ganas de pegarle, echo humo, exploté, perdí los estribos', ['anger.enraged', 'anger.frustrated', 'anger.resentful']],
  ['no es justo, no me parece justo', ['anger.resentful', 'sadness.hurt', 'anger.frustrated']],
  ['nada me sale, nada funciona, todo sale mal, todo me sale mal, no me sale, nada me sale bien, no avanzo, no me salen, doy vueltas en círculos', ['anger.frustrated', 'sadness.discouraged', 'fear.helpless']],
  ['no me escuchan, no me escucha, nadie me escucha, no me hacen caso, no me hace caso, me ignoran, me ignora, no me responde, no me contesta, me interrumpen, me interrumpe, me deja en visto, me dejó en visto, me ignoró', ['anger.frustrated', 'sadness.lonely', 'sadness.hurt', 'sadness.rejected']],
  ['no me valoran, no me valora, nadie me ayuda, no me ayudan, todo lo hago yo, no me lo agradecen, ni las gracias, tengo que hacer todo, nadie más hace', ['anger.resentful', 'anger.frustrated', 'sadness.hurt', 'low.drained']],
  ['de malas, mal humor, mal día, día malo, día horrible, día difícil, mala semana, pésimo día, peor día, día de perros, pie izquierdo, día de esos', ['anger.annoyed', 'low.drained', 'sadness.melancholy', 'sadness.discouraged']],

  // Tomar distancia
  ['no quiero hablar, no tengo ganas de hablar, no quiero ver a nadie, no quiero salir, no quiero estar con nadie, no quiero ver gente, no quiero saber nada, no estoy para nadie, no quiero contestar, demasiada gente, no me hablen, que nadie me hable', ['low.drained', 'fear.overwhelmed', 'low.disconnected', 'anger.annoyed', 'sadness.melancholy']],
  ['dejen en paz, deje en paz, déjenme en paz, déjame en paz, quiero estar solo, quiero estar sola, necesito estar solo, necesito estar sola, prefiero estar solo, prefiero estar sola, estar a solas, dejen solo, dejen sola, déjenme solo, déjenme sola, necesito espacio, necesito mi espacio, tiempo para mí, un rato para mí, un poco de silencio, que se vayan todos', ['low.drained', 'fear.overwhelmed', 'anger.annoyed', 'low.disconnected']],
  ['no me siento yo, no soy yo, en automático, en las nubes, en otro lado, no estoy aquí, como en una nube, como un robot, no parece real, como si no fuera yo, no conectado, no conectada', ['low.disconnected', 'low.numb', 'disgust.uncomfortable']],
  ['no siento nada, vacío por dentro, vacía por dentro, me siento vacío, me siento vacía', ['low.numb', 'low.disconnected', 'sadness.hopeless', 'body.empty-feeling']],

  // Los demás
  ['nadie me entiende, no me entiende, no me entienden, nadie me comprende, no me comprende, no me comprenden, incomprendido, incomprendida', ['sadness.lonely', 'anger.frustrated', 'low.disconnected', 'sadness.hurt', 'sadness.rejected']],
  ['a nadie le importo, no le importo, no les importo, nadie me quiere, no me quiere, no me quieren, nadie me llama, nadie me busca, soy invisible, siento invisible, como si no existiera, se olvidó de mi, se olvidaron de mi, no se acordó, no se acordaron, no me escribe, no me llamó, no me habla, no querido, no querida', ['sadness.rejected', 'sadness.lonely', 'sadness.hurt']],
  ['no tengo con quien hablar, no tengo a nadie, no tengo amigos, no encajo, me dejaron fuera, me dejaron de lado, me hicieron a un lado, me excluyeron, me excluyen, no me invitaron, no me toman en cuenta, ceno solo, ceno sola, casa vacía, no me avisaron, ni me avisaron, no hay con quien hablar', ['sadness.lonely', 'sadness.rejected', 'sadness.hurt', 'low.disconnected']],
  ['no quiero estar solo, no quiero estar sola, no me gusta estar solo, no me gusta estar sola', ['sadness.lonely', 'fear.vulnerable', 'low.disconnected']],
  ['extraño a, extraño mi, te extraño, lo extraño, extraño ser, extraño estar, extraño sentirme, echo de menos, me hace falta, me haces falta, añoro, cómo quisiera verte, lejos de mi familia, lejos de casa, extraño tanto', ['sadness.lonely', 'sadness.grieving', 'sadness.melancholy']],
  ['se murió, murió mi, falleció, velorio, funeral, perdí a mi, se nos fue', ['sadness.grieving', 'sadness.heartbroken', 'sadness.lonely']],
  ['me dejó mi, me dejó por, me rompió el corazón, corazón roto', ['sadness.heartbroken', 'sadness.rejected', 'sadness.hurt', 'sadness.grieving']],
  ['yo terminamos, yo cortamos, terminamos la relación, nos separamos, rompimos, divorcio, terminó conmigo', ['sadness.heartbroken', 'sadness.rejected', 'sadness.lonely', 'calm.relieved']],
  ['me dolió, me duele que, me duele lo que, me hirió, me lastimó, me trataron mal, me trató mal, me habló feo, me gritó, me gritaron, lo que me dijo, lo que me dijeron, se portó mal, me regañó, me regañaron', ['sadness.hurt', 'sadness.rejected', 'anger.resentful']],
  ['me mintió, me mintieron, me engañó, me engañaron, me traicionó, a mis espaldas, me falló, me fallaron, no confío en él, no confío en ella, no confío en nadie, me ocultó, me escondió, puñalada', ['anger.betrayed', 'sadness.hurt', 'anger.enraged', 'sadness.disappointed']],
  ['no salió como, no salió bien, esperaba más, me quedaron mal, me quedó mal, me dejó plantado, me dejó plantada, no se pudo, me quedé con las ganas, me hice ilusiones, me cancelaron, me canceló, tanto esfuerzo', ['sadness.disappointed', 'sadness.discouraged', 'anger.frustrated']],

  // Pensamientos que no paran
  ['no puedo dejar de pensar, no dejo de pensar, no paro de pensar, no puedo parar de pensar, le doy vueltas, dando vueltas, la cabeza no para, la mente no para, quita el sueño, vueltas en la cabeza, vueltas a lo mismo, comiendo la cabeza, repasando, no me saco de la cabeza, no se me quita de la cabeza', ['fear.worried', 'low.restless', 'fear.anxious', 'fear.overwhelmed']],
  ['en mañana, lo de mañana, algo malo, va a salir mal, y si sale mal, me da pavor, pavor, me da cosa, me preocupa, y si no, y si algo', ['fear.nervous', 'fear.worried', 'fear.uncertain']],
  ['me va a dar algo, me estoy volviendo loco, me estoy volviendo loca, crisis de nervios, me entra el pánico, me tiembla todo', ['fear.anxious', 'fear.overwhelmed', 'fear.scared']],
  ['no sé qué va a pasar, no sé qué pasará, no sé qué va a ser, esperando los resultados, esperando resultados, esperando noticias', ['fear.uncertain', 'fear.worried', 'fear.anxious']],
  ['no sé qué hacer, no sé por dónde empezar', ['surprise.confused', 'fear.uncertain', 'fear.helpless', 'fear.overwhelmed']],
  ['no sé por qué, no sé porque, no sé qué me pasa, no sé qué tengo, no sé qué siento, no sé cómo me siento, no sé explicarlo, no sé explicar, no lo sé explicar, no puedo explicar, siento raro, siento rara, ando raro, ando rara', ['surprise.confused', 'disgust.uncomfortable', 'fear.uncertain']],
  ['por un lado, una parte de mí, no sé qué pensar, no sé cómo sentirme', ['surprise.conflicted', 'surprise.confused', 'surprise.torn']],
  ['no me decido, no puedo decidir, no puedo decidirme, no sé si, no sé cuál', ['surprise.torn', 'surprise.hesitant', 'fear.uncertain', 'surprise.conflicted']],
  ['no seguro, no segura', ['fear.uncertain', 'surprise.hesitant', 'fear.insecure', 'surprise.torn']],
  ['no puedo creer, no lo puedo creer, no me lo creo, no me lo esperaba, no lo vi venir, salió de la nada, me quedé helado, me quedé helada, me quedé de piedra, en shock, me cayó de sorpresa', ['surprise.shocked', 'surprise.amazed', 'surprise.confused']],
  ['algo anda mal, algo no está bien, algo raro, mala espina, siento extraño, siento extraña, mal presentimiento, no me gusta nada', ['disgust.uncomfortable', 'fear.anxious', 'surprise.confused', 'low.disconnected']],
  ['no cómodo, no cómoda, no a gusto', ['disgust.uncomfortable', 'fear.nervous', 'surprise.hesitant']],
  ['no tranquilo, no tranquila, no relajado, no relajada, no en paz, no tengo paz, no me calmo, no puedo calmarme, no me puedo calmar, no puedo relajarme, no me puedo relajar, no puedo estar quieto, no puedo estar quieta, no me quedo quieto, no me quedo quieta, no paro quieto, no paro quieta, demasiado café', ['low.restless', 'fear.anxious', 'fear.nervous', 'body.hard-to-sit-still']],

  // Demasiado, o sin fuerzas
  ['no puedo más, no doy más, no doy abasto, me supera, me rebasa, se me junta todo, se me viene encima, al límite, no me alcanza el tiempo, no tengo tiempo, no me da la vida, mil cosas, tantas cosas, muchas cosas que hacer, tanto que hacer, no llego a todo, no llego, hasta el cuello, me falta tiempo, todos me piden, se me acumula, no sé ni por dónde', ['fear.overwhelmed', 'low.exhausted', 'fear.helpless', 'low.drained']],
  ['no puedo dormir, no dormí, no he dormido, no pude dormir, dormí mal, dormí poco, no duermo, sin dormir, me caigo de sueño, muerto de sueño, muerta de sueño, no pegué ojo, dormiría, me duermo en, me estoy durmiendo, se me cierran los ojos, despierto desde, despierta desde, horas despierto, horas despierta', ['low.exhausted', 'fear.anxious', 'low.restless', 'body.heavy-eyes']],
  ['sin energía, sin fuerzas, no tengo energía, no tengo fuerzas, sin pilas, día pesado, semana pesada, necesito descansar, necesito un descanso, necesito vacaciones, no me puedo levantar, no puedo levantarme, no puedo ni, hecho polvo, hecha polvo, molido, molida, no me quedan fuerzas, sin batería, me arrastro', ['low.drained', 'low.exhausted', 'fear.overwhelmed', 'low.unmotivated']],
  ['no me puedo concentrar, no puedo concentrarme, no me concentro', ['low.restless', 'fear.overwhelmed', 'low.exhausted', 'surprise.confused']],
  ['no tengo ganas, sin ganas, no me dan ganas, no quiero hacer nada, no me motiva, nada me motiva, no tengo ánimo, sin ánimo, me da flojera, me da pereza, me cuesta levantarme, me cuesta arrancar, me cuesta todo, lo dejo para mañana, no me levanto, no quiero levantarme, tirado en la cama, tirada en la cama, qué pereza, qué flojera, qué hueva', ['low.unmotivated', 'low.drained', 'low.numb', 'sadness.melancholy']],
  ['no me interesa, nada me interesa, no me emociona, no me entusiasma', ['low.unmotivated', 'disgust.bored', 'calm.indifferent']],
  ['nada que hacer, todos los días lo mismo, todos los días igual, se me hace eterno, se me hace eterna, se me hace larga, se me hace largo, qué aburrido, qué rollo', ['disgust.bored', 'low.unmotivated', 'low.restless', 'calm.indifferent']],
  ['nada tiene sentido, no tiene sentido, sin esperanza, sin esperanzas, no esperanza, no tengo esperanzas, perdí la esperanza, perdí las esperanzas, perdiendo la esperanza, de qué sirve, tirar la toalla, me rindo, no va a mejorar, para qué intentarlo, para qué me esfuerzo, no hay caso, nunca va a cambiar, no le veo salida', ['sadness.hopeless', 'sadness.discouraged', 'fear.helpless', 'low.numb']],
  ['no puedo hacer nada, no depende de mí, no está en mis manos', ['fear.helpless', 'anger.frustrated', 'fear.uncertain']],

  // Tristeza, y decir que no es un buen momento
  ['ganas de llorar, quiero llorar, voy a llorar, a punto de llorar, no paro de llorar, no dejo de llorar, no puedo dejar de llorar, no puedo parar de llorar, se me salen las lágrimas, aguantando las lágrimas', ['body.watery-eyes', 'sadness', 'fear.overwhelmed', 'sadness.hurt', 'sadness.melancholy']],
  ['me duele el alma, me duele todo', ['sadness.grieving', 'sadness.heartbroken', 'sadness.hurt']],
  ['llorar de alegría, lloré de alegría, llorar de felicidad', ['body.watery-eyes', 'joy.grateful', 'calm.relieved', 'connection.loved']],
  ['no bien', ['fear.overwhelmed', 'low.drained', 'fear.anxious']],
  ['bajoneado, bajoneada, de bajón, decaído, decaída, achicopalado, achicopalada', ['sadness', 'sadness.discouraged', 'sadness.melancholy', 'low.drained']],

  // Cómo se ve la persona
  ['mi culpa, la regué, cometí un error, me equivoqué, hice mal, no debí, debí haber, tendría que haber, metí la pata, la cagué, lo arruiné, debería haber, no tenía que haber, le debo una disculpa, me arrepiento', ['shame.guilty', 'disgust.ashamed', 'sadness.disappointed']],
  ['me odio, no me perdono, no me lo perdono, enojado conmigo, enojada conmigo, mal conmigo, no orgulloso, no orgullosa', ['disgust.ashamed', 'shame.guilty', 'shame.inadequate']],
  ['decepcionado de mí, decepcionada de mí, decepcionado conmigo, decepcionada conmigo', ['sadness.disappointed', 'shame.inadequate', 'shame.guilty']],
  ['hice el ridículo, qué oso, qué vergüenza, me da vergüenza, se rieron de mí, se burlaron de mí, trágame tierra, delante de todos, frente a todos, enfrente de todos, todos me miraban', ['shame.embarrassed', 'disgust.ashamed', 'fear.insecure']],
  ['me da pena, qué pena', ['shame.embarrassed', 'sadness.melancholy', 'disgust.ashamed']],
  ['no suficiente, no valgo, no sirvo, todo lo hago mal, no hago nada bien, soy un fracaso, mejores que yo, mejor que yo, me quedo atrás, no estoy a la altura, todos menos yo, menos yo, los demás ya tienen, todos ya tienen, no doy la talla, todos avanzan', ['shame.inadequate', 'fear.insecure', 'disgust.ashamed', 'sadness.discouraged']],
  ['qué dirán, piensan de mí, piensen de mí, me juzgan, me juzguen, no confío en mí, me veo fea, me veo feo, cómo me veo, me veo mal', ['fear.insecure', 'shame.embarrassed', 'disgust.uncomfortable', 'fear.vulnerable']],

  ['siento perdido, siento perdida, estoy perdido, estoy perdida', ['surprise.confused', 'fear.helpless', 'fear.uncertain', 'low.disconnected']],

  // Lo bueno
  ['muero de ganas, ganas de verte, ganas de verlo, ganas de verla, ilusionado, ilusionada, qué ilusión, me hace ilusión, qué emoción, no veo la hora, no puedo esperar, cuento los días, contando los días', ['joy.excited', 'joy.hopeful', 'anger.impatient']],
  ['me salió bien, salió bien, salió todo bien, todo salió bien, lo logré, lo logramos, buena noticia, buenas noticias, todo va bien, por fin terminé, por fin acabé, aprobé, pasé el examen, ganamos, ganó mi, me ascendieron, me dieron trabajo, valió la pena, me aceptaron, yo solito, yo solita', ['joy.proud', 'calm.relieved', 'joy.satisfied', 'joy.excited']],
  ['todo en calma, sin prisa, sin preocupaciones, qué paz, no me falta nada', ['joy.peaceful', 'calm.content', 'calm.comfortable', 'calm.present']],
  ['un peso de encima, un peso menos, pasó lo peor, menos mal, qué alivio, por fin se acabó, por fin terminó, me quité un peso, puedo respirar, no era nada, salió negativo, falsa alarma', ['calm.relieved', 'joy.peaceful', 'joy.satisfied']],
  ['de buenas, buen humor, me divertí, nos divertimos, nos reímos, la pasé bien, la pasamos bien, lo pasé bien, lo pasamos bien, buen día, gran día, lindo día, bonito día, mejor día, me hizo reír, muerta de risa, muerto de risa, nos morimos de risa, no paro de reír, no paro de sonreír, no puedo parar de sonreír, no puedo dejar de sonreír, no puedo parar de reír', ['joy', 'joy.playful', 'joy.satisfied', 'calm.content']],
  ['quiero aprender, quiero saber más, quiero probar, tengo una idea, tantas ideas', ['joy.curious', 'joy.inspired', 'joy.excited']],
  ['agradezco, doy gracias, gracias a, qué suerte', ['joy.grateful', 'connection.supported', 'connection.loved']],
  ['no pierdo la esperanza, no he perdido la esperanza, no perder la esperanza', ['joy.hopeful', 'joy.confident']],
  ['siento mejor, estoy mejor, estar mejor, mucho mejor', ['calm.relieved', 'joy.hopeful', 'calm.content']],
  ['va a salir bien, todo va a estar bien, va a mejorar, va mejorando', ['joy.hopeful', 'calm.relieved', 'joy.confident']],
  ['yo puedo, puedo con esto', ['joy.confident', 'joy.hopeful']],
  ['bien conmigo', ['joy.proud', 'joy.confident', 'calm.content']],
  ['cuento con, me apoya, me apoyan, me ayudó, me ayudaron, estuvo conmigo, me acompañó, me acompañaron, está para mí, están para mí, estuvo ahí', ['connection.supported', 'joy.grateful', 'connection.loved']],
  ['me entiende, me entienden, me escucha, me escucharon, puedo ser yo, le puedo contar, siento en confianza', ['connection.understood', 'connection.close', 'connection.supported']],
  ['me enamoré, enamorado, enamorada, me gusta alguien, me quiere, me quieren, lo quiero mucho, te quiero, lo amo, me abrazó, me dio un abrazo, me tomó la mano, quiero a mi, amo a mi, con mi gente, con los míos', ['connection.loved', 'connection.close', 'joy.grateful', 'joy.excited']],
  ['me da igual, no me importa, qué más da, me vale, me da lo mismo, ni fu ni fa, como sea', ['calm.indifferent', 'low.numb', 'low.unmotivated']],
  ['no mal, ni bien ni mal, ahí voy, ahí la llevo, más o menos, día normal, no me quejo, ahí vamos', ['calm.okay', 'calm.content', 'calm.indifferent']],
];

export const PHRASES: Readonly<Record<keyof Words, Phrases>> = { en, es };
