/** The twelve who can be helped to remember themselves (T-176): what they look like, what they want and what they do. */
import { still } from './still.ts';

export interface Person {
  readonly id: string;
  readonly name: string;
  readonly was: string;
  /** What they ask of a room of their own, as tags of things. */
  readonly wants: string;
  readonly likes: string;
  /** What they do for the homestead once they live in it, and once all three memories are back. */
  readonly does: string;
  readonly best: string;
  /** What they give on the third memory. */
  readonly gift: readonly (readonly [string, number])[];
  /** Before a face; at the first memory; at the second; at the third. */
  readonly says: readonly [string, string, string, string];
  /** Small talk, once at home. */
  readonly talk: readonly string[];
}
export const PEOPLE = still<Person[]>([
  { id: 'halla', name: 'Old Halla', was: 'cook', wants: 'kitchen', likes: 'Anything with a pot in it',
    does: 'Every dawn she leaves two meals in a kitchen barrel, from whatever is stored.', best: 'Teaches the harvest feast, and cooks four.', gift: [['feast', 2], ['seed-sunsquash', 6]],
    says: ['It holds its hand as if there were a spoon in it.', 'Oh. Oh, I know that dent. That was the winter with the twins.', 'Eleven at the table. I always laid for twelve. In case.', 'Nutmeg! The last line is nutmeg. — Halla. My name is Halla, and you are far too thin.'],
    talk: ['Sit. You can save the world with something in you.', 'The dead come in smelling of rain. I give them bread to hold. They like to hold it.', 'I tasted the soup and there was my mother, plain as day, telling me it wanted salt.', 'If you find a goose, do not make friends with it.'] },
  { id: 'wick', name: 'Wick', was: 'lamplighter', wants: 'light', likes: 'Lamps, the more the better',
    does: 'Relights every lamp the Forgetting has put out, and lights your waylights again each dusk.', best: 'Waylights reach five paces further.', gift: [['lamplighters-ring', 1], ['copper-lantern', 4]],
    says: ['It stands under the lamp and looks up.', 'One match. I was saving it. I was — what was I saving it for?', 'Forty lamps. Twice a night. The dogs all knew me.', 'The blue one was for the harbour. So they could find the way in. I am Wick. I used to light the way in.'],
    talk: ['A lamp is only a promise with a wick in it.', 'You left one burning by the well. Good. Leave it.', 'I walk the round still. It is shorter. I walk it twice.', 'Dark is all right, you know. It is only when it is nobody’s dark.'] },
  { id: 'tamsin', name: 'Tamsin Reed', was: 'gardener', wants: 'plant', likes: 'Green things in pots',
    does: 'Waters every field within the light each dawn, and picks what is ripe into the nearest chest.', best: 'One crop in four comes up twofold.', gift: [['seed-rememberance', 6], ['verdant-charm', 1]],
    says: ['It is looking at your garden the way one looks at a child who has grown.', 'Late ones. Do not give up on. That is my hand. I wrote that.', 'It fits. Look, it fits, there is where my thumb goes.', 'It blew off on the hill and we ran after it, and we fell over laughing, and that was when I knew. Tamsin. Tamsin Reed.'],
    talk: ['Do not look at them so hard. They will come up when they are ready.', 'Everything I plant here comes up a colour I had forgotten.', 'Slugs. Even at the end of the world. I find that very comforting.', 'The orchard to the east has not stopped blooming. Somebody ought to tell it that it may.'] },
  { id: 'orrin', name: 'Orrin Slate', was: 'miner', wants: 'work', likes: 'A bench, a bit of ore on the shelf',
    does: 'Goes down each night and brings up ore of the deepest landing you have rung.', best: 'Twice as much of it, and now and then a stone.', gift: [['miners-charm', 1], ['blast-charge', 12]],
    says: ['It keeps its head low, as if there were a roof.', 'You keep the stub. That is the rule. It saw you out, so you keep it.', 'Four of us. Then three. I cut the lines myself.', 'Two long, one short: still here, Marta, still here. I am late. My name is Orrin, and I am very late.'],
    talk: ['Third landing. Silver. I told her I would be back by supper.', 'Rock is honest. It tells you before it goes.', 'She wrote it on a stone, you know. That I was late. She waited long enough to carve it.', 'Always count the lamps on the way down.'] },
  { id: 'ebba', name: 'Sister Ebba', was: 'healer', wants: 'brew', likes: 'A quiet room with a still in it',
    does: 'Mends you whole whenever you come home, and brews two draughts each dawn.', best: 'You wake with one heart more, until noon.', gift: [['deep-mending-draught', 6], ['heartglass', 1]],
    says: ['Its hands keep folding something that is not there.', 'I always stopped at that one. There was a name I said there.', 'We had so much of it, that last quiet week. We thought it was over.', 'Page ninety. I was on page ninety, and somebody called me, and I put them down. Ebba. They called me Ebba.'],
    talk: ['Show me that hand. No, the one you are hiding.', 'I do not know which saint is left. I say good night to all of them.', 'Forgetting is not always an illness. This is.', 'Rest is work. Ask anyone who has tried it.'] },
  { id: 'jory', name: 'Jory Pell', was: 'peddler', wants: 'store', likes: 'Chests, crates, somewhere to keep things',
    does: 'Opens his pack at the stall every day: he buys anything, and sells what you have not found.', best: 'His prices fall by a fifth and his pack is twice as deep.', gift: [['till', 1], ['diggers-band', 1]],
    says: ['It pats its pockets, one after another.', 'Ha! They only lose to children. You would be surprised how many children there are.', 'Paid. Paid. Forgiven. Forgiven. — I was not a very good peddler, was I?', 'Two grams heavy, in your favour. My father’s idea. Pell and Son. I am the son! Jory!'],
    talk: ['Everything is worth something to somebody. That is the whole trade. The rest is walking.', 'I would sell you my boots, but then how would I leave?', 'The dead tip better than the living ever did.', 'Never buy a compass that points somewhere interesting.'] },
  { id: 'maren', name: 'Maren Quill', was: 'mapmaker', wants: 'books', likes: 'Books, a desk, a good lamp',
    does: 'Draws the land for thirty paces further round wherever you go, and marks one ruin each dawn.', best: 'Marks keepsakes, and what kind of place each one lies in.', gift: [['deepwatch-amulet', 1], ['buried-kingdom-chart', 3]],
    says: ['It is reading the ground.', 'It does not point north. It never did. I followed it anyway; that is how I got the job.', 'Every house. I drew every house. You can even see the washing.', 'I ran out of ink at the headland and thought: tomorrow. — Maren Quill. Put that in the corner, would you? One signs one’s maps.'],
    talk: ['Blank is a colour too. I used to charge extra for it.', 'There is a coast. I am nearly sure there is a coast.', 'You walk in circles, did you know? Rather good circles.', 'I keep drawing the same village. I expect somebody lives there.'] },
  { id: 'bertil', name: 'Bertil Cog', was: 'clockmaker', wants: 'engine', likes: 'Something that ticks, or could',
    does: 'Keeps the machines oiled: they turn a quarter faster, and never stop for want of a hand.', best: 'Every machine asks for one turn less.', gift: [['ember-core', 2], ['spark-charm', 1]],
    says: ['It is counting under its breath.', 'It wants to sing. There was a — hold it still — there was a very small spring.', 'That scratch! Eleven years I looked through that scratch!', 'For when it does not matter what time it is. She gave it to me on a Sunday. Bertil Cog. I am never late, except today.'],
    talk: ['Tick. Tick. Did you hear that? It nearly skipped.', 'A machine is only a very patient friend.', 'Down in the Quarter the clocks still run. I should like to know who winds them.', 'Do not tell me the time. I should like to guess.'] },
  { id: 'isolde', name: 'Isolde Thread', was: 'seamstress', wants: 'cloth', likes: 'Curtains, a rug, something soft',
    does: 'Weaves by day: three linen each dawn, and velvet when there is silk.', best: 'What you wear turns a twentieth more of every blow.', gift: [['royal-velvet', 8], ['oathkeepers-ring', 1]],
    says: ['It is looking at your sleeve, where the seam has gone.', 'Right through, look. That was the wedding dress. I would not stop for blood.', 'Red. I was mending something red and somebody small was standing in it.', 'There were two. I finished one. — I will finish the other. My name is Isolde, and I will finish the other.'],
    talk: ['Stand still. You have been going about with that hem?', 'I have started the second mitten. I am in no hurry with it.', 'Cloth remembers the body longer than people do.', 'Wine will not come out. Neither will most things. One embroiders over it.'] },
  { id: 'garrick', name: 'Garrick Vane', was: 'soldier', wants: 'guard', likes: 'Arms on the wall, a door that locks',
    does: 'Stands watch by the Hearth and fights whatever comes.', best: 'Strikes twice as hard, and rings the bell a night before a Tide.', gift: [['wardens-ring', 1], ['sentinels-sting', 1]],
    says: ['It stands with its back to the wall and watches the door.', 'They gave it to us for staying. I cut the ribbon off. The others stayed longer.', 'I kept it sharp every day, so that I would never have to.', 'I went back for it. It was a bit of cloth. It was all of us. Vane. Sergeant Garrick Vane. Who is on watch here?'],
    talk: ['I have the door. Sleep.', 'They come from the dark side. There is always a dark side.', 'You hold that thing as if it might bite you. It might.', 'I was brave once, for about four minutes. The rest was standing.'] },
  { id: 'liv', name: 'Liv Harrow', was: 'brewer', wants: 'barrel', likes: 'Barrels, honey, good company',
    does: 'Keeps the bees: honey every dawn, and mead when there is enough of it.', best: 'Two more guests come every night, for the mead.', gift: [['beehive', 4], ['mead', 12]],
    says: ['There is a bee sitting on its shoulder. It does not seem to mind.', 'They always got to it first. I used to say: well, leave me some, then.', 'It was raining and there was nobody in. I had such a nice evening.', 'To the bride! And I hit it so hard that — oh, everybody jumped. Liv! It’s Liv! Is there anything to drink?'],
    talk: ['You have to tell the bees when somebody dies. I have told them about everybody. They took it well.', 'Six weeks. If you open it sooner I shall know.', 'The lost get drunk on the smell, poor loves.', 'I never met anybody I could not like after two cups.'] },
  { id: 'corvin', name: 'Corvin Lark', was: 'fiddler', wants: 'music', likes: 'Something with strings on it',
    does: 'Plays at the stall at night: guests stay longer and pay a tenth more.', best: 'Finishes the tune. The Forgetting bites a fifth less, wherever it can be heard in memory.', gift: [['harp', 1], ['kindling-amulet', 1]],
    says: ['Its foot is tapping, very quietly.', 'A. That’s an A. — Listen, everything in the room is trying to be an A.', 'I broke it because I could not get the fifth bar. I kept it because I was sorry.', 'Four bars, and then you came in with the coffee. That’s how it goes on! It goes on like you coming in with the coffee! Corvin. Corvin Lark.'],
    talk: ['I have the fifth bar. Do not speak to me, I will lose the sixth.', 'Silence is only the part where you turn the page.', 'It wants a harp. Everything wants a harp.', 'The dead dance very well. No weight on their feet.'] },
]);
export const personOf = (id: string): Person => PEOPLE.find((p) => p.id === id)!;
/** Names and manners for those who only pass through. */
export const GUESTS = still([
  'It turns the thing over, looking for where it was once mended.', 'It has brought its own string to tie it with.', 'It would like to be asked how it has been.',
  'It smells of apples.', 'It is wearing somebody else’s hat.', 'It hums, a little flat.', 'It keeps to the edge of the light.', 'It counts its glints twice, and then a third time.',
  'It thanks the shelf.', 'It was somebody’s aunt.', 'It has sand in its shoes.', 'It cannot remember what the thing is for, but it is certain it needs one.',
]);
/** What guests may be after: a tag of goods, how they ask for it, and who counts. */
export interface Want { readonly id: string; readonly says: string; readonly kinds: readonly string[]; readonly tags?: readonly string[] }
export const WANTS = still<Want[]>([
  { id: 'warmth', says: 'something warm to eat', kinds: ['food', 'drink'] },
  { id: 'light', says: 'something that shines', kinds: ['object'], tags: ['light'] },
  { id: 'arms', says: 'a blade, for the road', kinds: ['weapon', 'ammo', 'offhand'] },
  { id: 'metal', says: 'good metal', kinds: ['part', 'raw'], tags: ['bar', 'ore'] },
  { id: 'gems', says: 'a stone with light in it', kinds: ['raw', 'part', 'trinket'], tags: ['gem', 'trinket'] },
  { id: 'curios', says: 'something from before', kinds: ['curio'] },
  { id: 'draughts', says: 'a draught, for the chest', kinds: ['draught'] },
  { id: 'cloth', says: 'cloth, a coat, a curtain', kinds: ['part', 'armour', 'object'], tags: ['cloth', 'rug'] },
  { id: 'furniture', says: 'a chair to sit in', kinds: ['object'], tags: ['seat', 'table', 'bed', 'books', 'grand', 'fine'] },
  { id: 'garden', says: 'something that grows', kinds: ['seed', 'object', 'raw', 'food'], tags: ['plant', 'crop', 'seeds', 'flower', 'mushroom'] },
  { id: 'fish', says: 'a fish; it does not say why', kinds: ['raw'], tags: ['fish'] },
  { id: 'armour', says: 'a coat of something hard', kinds: ['armour', 'offhand'] },
]);
