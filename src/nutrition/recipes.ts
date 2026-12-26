import { FOOD_CATALOG } from './foods.ts';
import type { FoodCatalogItem, MealDifficulty, ProMealItem } from './types.ts';

interface RecipeDetail {
  prepTimeMin: number;
  cookTimeMin: number;
  difficulty: MealDifficulty;
  ingredients: string[];
  instructions: string[];
  healthTip: string;
}

export const BUILT_IN_RECIPES: Record<string, RecipeDetail> = {
  // === Breads & Grains ===
  'roti-whole-wheat': {
    prepTimeMin: 10,
    cookTimeMin: 10,
    difficulty: 'Easy',
    ingredients: [
      '30g whole wheat flour (chakki atta)',
      '20 ml warm water (as needed)',
      'Pinch of salt (optional)',
      'Dry flour for dusting',
    ],
    instructions: [
      'Knead whole wheat flour with warm water into a soft, smooth dough; rest covered for 10 minutes.',
      'Divide into a small ball, dust lightly with dry atta, and roll evenly into a thin circle.',
      'Place on a preheated tawa over medium-high heat until small bubbles appear.',
      'Flip and cook the other side briefly, then puff directly over a low open flame or press with a clean cloth.',
      'Serve warm plain or with a light brush of ghee if your calories allow.',
    ],
    healthTip: 'Whole wheat gives steady energy and fiber—pair 2 rotis with dal or paneer for a balanced meal.',
  },
  'multigrain-roti': {
    prepTimeMin: 12,
    cookTimeMin: 10,
    difficulty: 'Easy',
    ingredients: [
      '25g whole wheat flour',
      '5g jowar (sorghum) flour',
      '5g bajra or ragi flour',
      '5g besan (chickpea flour)',
      'Warm water to knead',
      'Pinch of ajwain (carom seeds)',
    ],
    instructions: [
      'Mix all flours and ajwain in a bowl and add warm water gradually to form a pliable dough.',
      'Rest for 10 minutes so the millet flours absorb moisture properly.',
      'Pat or roll gently between parchment or dusted board into a medium circle.',
      'Cook on a hot tawa for 45–60 seconds per side, pressing edges lightly until golden spots form.',
    ],
    healthTip: 'Adding besan and millets bumps up protein and fiber while lowering the glycemic response.',
  },
  'steamed-brown-rice': {
    prepTimeMin: 10,
    cookTimeMin: 25,
    difficulty: 'Easy',
    ingredients: [
      '50g raw brown rice',
      '150 ml water',
      'Pinch of salt',
      'Optional: 1/2 tsp cumin seeds',
    ],
    instructions: [
      'Rinse brown rice twice under cool water and soak for 15 minutes for fluffier grains.',
      'Transfer rice, water, and a pinch of salt to a pot or pressure cooker.',
      'Simmer covered for 22–25 minutes (or 2 whistles on medium flame in a cooker) until tender.',
      'Turn off heat, rest covered for 5 minutes, and fluff gently with a fork.',
    ],
    healthTip: 'Keep brown rice portioned at 1 katori alongside 1.5 katoris of protein curry or dal.',
  },
  'steamed-white-rice': {
    prepTimeMin: 5,
    cookTimeMin: 15,
    difficulty: 'Easy',
    ingredients: [
      '50g raw white rice (sona masoori or basmati)',
      '120 ml water',
      'Pinch of salt',
    ],
    instructions: [
      'Wash rice until the water runs mostly clear and drain well.',
      'Add rice and water to a saucepan or rice cooker with a pinch of salt.',
      'Bring to a boil, reduce heat to low, cover tightly, and steam for 12–14 minutes.',
      'Rest off the heat for 5 minutes before fluffing and serving.',
    ],
    healthTip: 'Easy to digest post-workout—always pair white rice with high fiber salad and lean protein.',
  },

  // === Dals & Curries ===
  'dal-tadka': {
    prepTimeMin: 10,
    cookTimeMin: 20,
    difficulty: 'Easy',
    ingredients: [
      '40g yellow toor or moong dal',
      '1/2 small onion, finely chopped',
      '1/2 tomato, chopped',
      '1 tsp ghee or cold-pressed oil',
      '1/2 tsp cumin seeds, 2 garlic cloves, 1 green chilli',
      '1/4 tsp turmeric, pinch of hing, salt, fresh coriander',
    ],
    instructions: [
      'Rinse dal well and pressure cook with turmeric, salt, and 1 cup water until soft (2–3 whistles).',
      'Whisk lightly and adjust consistency with a splash of hot water.',
      'In a small tadka pan, heat ghee, crackle cumin seeds, then sauté garlic, green chilli, and onion until golden.',
      'Stir in chopped tomato and pinch of hing; cook until soft.',
      'Pour hot tadka over cooked dal, garnish with coriander, and serve.',
    ],
    healthTip: 'A single teaspoon of ghee gives authentic aroma without blowing your daily fat budget.',
  },
  'rajma-masala': {
    prepTimeMin: 20,
    cookTimeMin: 30,
    difficulty: 'Medium',
    ingredients: [
      '50g dried red kidney beans (soaked overnight)',
      '1 small onion & 1 medium tomato, pureed or finely chopped',
      '1 tsp ginger-garlic paste',
      '1 tsp oil or ghee',
      '1/2 tsp cumin, 1/2 tsp coriander powder, 1/4 tsp garam masala, turmeric, salt',
    ],
    instructions: [
      'Drain soaked rajma and pressure cook with fresh water and salt for 15–20 minutes until creamy soft.',
      'Heat oil in a kadhai; add cumin seeds, onion, and ginger-garlic paste; sauté until browned.',
      'Add tomato puree and dry spices; cook until oil slightly separates.',
      'Add boiled rajma along with its cooking broth and mash a few beans to thicken the gravy.',
      'Simmer on low for 10 minutes, finish with garam masala and coriander.',
    ],
    healthTip: 'Rich in soluble fiber that keeps you full for 4+ hours—awesome for lunch meal prep.',
  },
  'chana-masala': {
    prepTimeMin: 20,
    cookTimeMin: 25,
    difficulty: 'Medium',
    ingredients: [
      '50g dried kabuli chana (soaked overnight)',
      '1 small onion, 1 tomato, 1 tsp ginger-garlic paste',
      '1 tsp mustard oil or olive oil',
      '1 tsp chana masala powder, 1/2 tsp amchur, cumin seeds, salt',
    ],
    instructions: [
      'Pressure cook soaked chickpeas with salt (and optional tea bag for dark colour) until tender.',
      'Heat oil, crackle cumin, and brown finely chopped onions with ginger-garlic paste.',
      'Add pureed tomato and chana masala spice blend; sauté for 4–5 minutes.',
      'Fold in cooked chickpeas and simmer 10 minutes, adding amchur and chopped coriander before serving.',
    ],
    healthTip: 'Combine chickpeas with cucumber salad and 1 roti for an iron- and protein-rich vegan plate.',
  },
  'palak-paneer': {
    prepTimeMin: 15,
    cookTimeMin: 15,
    difficulty: 'Medium',
    ingredients: [
      '150g fresh spinach (palak), washed',
      '60g low-fat paneer, cubed',
      '1/2 onion, 1/2 tomato, 2 cloves garlic, 1/2 inch ginger',
      '1 tsp oil or ghee',
      '1/2 tsp cumin seeds, 1/4 tsp garam masala, salt',
    ],
    instructions: [
      'Blanch spinach leaves in boiling water for 2 minutes, transfer to cold water, then blend into a smooth puree.',
      'Heat oil in a pan, crackle cumin seeds, and sauté garlic, ginger, and onions until translucent.',
      'Stir in chopped tomato and cook until soft, then add spinach puree and salt.',
      'Simmer 5 minutes, gently fold in paneer cubes and garam masala, and cook 2 more minutes.',
    ],
    healthTip: 'Skip heavy cream and blend a spoonful of low-fat curd for silky restaurant-style texture.',
  },

  // === Protein Mains ===
  'paneer-bhurji': {
    prepTimeMin: 10,
    cookTimeMin: 10,
    difficulty: 'Easy',
    ingredients: [
      '100g fresh paneer (low-fat preferred), crumbled',
      '1/2 onion, 1/2 tomato, 1/4 capsicum, finely chopped',
      '1 tsp oil or ghee',
      '1/2 tsp cumin, 1/4 tsp turmeric, red chilli, garam masala, salt, coriander',
    ],
    instructions: [
      'Heat oil in a non-stick skillet and crackle cumin seeds.',
      'Sauté chopped onion and capsicum for 2–3 minutes until lightly golden.',
      'Add tomato, turmeric, red chilli, and salt; cook until tomatoes soften.',
      'Add crumbled paneer and toss on medium heat for 2–3 minutes without overcooking so it stays moist.',
      'Finish with garam masala, fresh coriander, and a squeeze of lime.',
    ],
    healthTip: 'High-protein, low-carb hero—stuff into a multigrain roti wrap or serve with toasted sourdough.',
  },
  'paneer-tikka': {
    prepTimeMin: 20,
    cookTimeMin: 15,
    difficulty: 'Medium',
    ingredients: [
      '100g paneer, cubed',
      '30g thick hung curd (Greek yogurt works too)',
      '50g bell pepper & onion squares',
      '1 tsp ginger-garlic paste, 1/2 tsp tandoori masala, ajwain, turmeric, lemon juice, salt',
      '1 tsp mustard oil or spray oil',
    ],
    instructions: [
      'Whisk hung curd, ginger-garlic paste, spices, lemon juice, and oil into a thick marinade.',
      'Coat paneer cubes, onion, and bell pepper evenly; refrigerate for 15–20 minutes.',
      'Thread onto skewers or arrange in a single layer on an air-fryer tray or hot tawa.',
      'Grill or air-fry at 190°C for 10–12 minutes (turning halfway) until lightly charred at the edges.',
    ],
    healthTip: 'Air-frying saves ~100 kcal compared to deep-frying while keeping 17g+ protein intact.',
  },
  'chicken-curry-home': {
    prepTimeMin: 15,
    cookTimeMin: 25,
    difficulty: 'Medium',
    ingredients: [
      '130g bone-in or boneless skinless chicken pieces',
      '1 small onion & 1 tomato, chopped',
      '1 tsp ginger-garlic paste',
      '1 tsp oil',
      '1/2 tsp cumin, 1/2 tsp coriander powder, turmeric, Kashmiri chilli, garam masala, salt',
    ],
    instructions: [
      'Heat oil in a thick-bottomed pot; sauté onion until deep golden brown.',
      'Add ginger-garlic paste and cook 1 minute until raw smell fades.',
      'Stir in tomato and dry spices; cook until masala thickens.',
      'Add chicken pieces and sauté on high for 3–4 minutes to seal in juices.',
      'Pour 1/2 cup hot water, cover, and simmer 15–18 minutes until chicken is tender. Garnish with coriander.',
    ],
    healthTip: 'Skinless breast or thigh keeps protein high at 26g+ with minimal saturated fat.',
  },
  'grilled-chicken-breast': {
    prepTimeMin: 15,
    cookTimeMin: 12,
    difficulty: 'Easy',
    ingredients: [
      '140g raw boneless skinless chicken breast',
      '1 tsp olive oil',
      '1/2 tsp garlic powder, paprika, black pepper, dried oregano, salt',
      '1 tsp lemon juice',
    ],
    instructions: [
      'Pat chicken dry and pound lightly to even thickness so it cooks uniformly.',
      'Rub with olive oil, lemon juice, and all seasonings; rest for 10–15 minutes.',
      'Preheat a grill pan or skillet over medium-high heat.',
      'Cook 5–6 minutes per side until internal temperature reaches 74°C (no pink inside).',
      'Rest for 3 minutes before slicing across the grain so it stays juicy.',
    ],
    healthTip: 'Highest protein-to-calorie ratio in the catalog (~36g protein for under 200 kcal).',
  },
  'fish-curry': {
    prepTimeMin: 15,
    cookTimeMin: 15,
    difficulty: 'Medium',
    ingredients: [
      '130g firm white fish fillets or salmon cubes',
      '40 ml light coconut milk + 60 ml water',
      '1/2 onion, 1/2 tomato, curry leaves',
      '1 tsp oil, 1/2 tsp mustard seeds, turmeric, chilli powder, tamarind or kokum, salt',
    ],
    instructions: [
      'Marinate fish cubes lightly with turmeric and salt for 10 minutes.',
      'Heat oil in a shallow pan, pop mustard seeds and curry leaves, then sauté onion and tomato.',
      'Add turmeric, chilli powder, water, and a small piece of tamarind/kokum; bring to a gentle simmer.',
      'Stir in light coconut milk, slide in fish pieces, and cook gently covered for 6–8 minutes without breaking.',
    ],
    healthTip: 'Packed with omega-3 fats and fast-digesting lean protein—ideal for dinner.',
  },
  'tofu-stir-fry': {
    prepTimeMin: 10,
    cookTimeMin: 10,
    difficulty: 'Easy',
    ingredients: [
      '100g extra-firm tofu, pressed and cubed',
      '80g mixed broccoli, bell pepper, and carrot strips',
      '1 tsp sesame oil',
      '1 tbsp low-sodium soy sauce, grated garlic & ginger, pinch of chilli flakes',
    ],
    instructions: [
      'Pat tofu completely dry with kitchen towel so it crisps nicely.',
      'Heat sesame oil in a hot wok or non-stick pan and sear tofu cubes for 4–5 minutes until golden.',
      'Toss in garlic, ginger, and sliced vegetables; stir-fry on high for 3 minutes until crisp-tender.',
      'Drizzle soy sauce and chilli flakes, toss for 1 minute, and serve hot.',
    ],
    healthTip: 'Top with toasted sesame seeds for extra crunch and plant-based calcium.',
  },

  // === Breakfast ===
  poha: {
    prepTimeMin: 10,
    cookTimeMin: 10,
    difficulty: 'Easy',
    ingredients: [
      '55g flattened rice (medium/thick poha)',
      '1 tbsp raw peanuts',
      '1/2 small onion, green peas or carrot finely diced',
      '1 tsp oil, mustard seeds, curry leaves, green chilli, turmeric, salt, lemon juice',
    ],
    instructions: [
      'Rinse poha in a colander under water for 30 seconds and drain completely so it softens without getting mushy.',
      'Heat oil in a pan; toast peanuts until crunchy, then add mustard seeds, curry leaves, and chilli.',
      'Sauté onions and veggies for 3 minutes, then stir in turmeric and salt.',
      'Add drained poha, toss gently, cover on low heat for 2 minutes, and finish with lemon juice and coriander.',
    ],
    healthTip: 'Add 2 boiled eggs or a bowl of curd alongside to raise breakfast protein past 15g.',
  },
  'idli-sambar': {
    prepTimeMin: 10,
    cookTimeMin: 15,
    difficulty: 'Easy',
    ingredients: [
      '2 steamed rice-urad dal idlis (store or homemade fermented batter)',
      '1 katori vegetable sambar (toor dal, drumstick/carrot, tamarind, sambar powder)',
      'Curry leaves & mustard seed tempering',
    ],
    instructions: [
      'Grease idli moulds very lightly, pour fermented batter to 3/4 full, and steam for 10–12 minutes.',
      'Check with a toothpick—if it comes out clean, let cool 2 minutes before unmoulding.',
      'Warm sambar simmering with mixed veggies like carrot, bottle gourd, and drumstick.',
      'Serve 2 fluffy idlis generously topped with hot sambar.',
    ],
    healthTip: 'Fermented batter supports gut health and delivers low-fat, clean morning energy.',
  },
  'plain-dosa': {
    prepTimeMin: 5,
    cookTimeMin: 8,
    difficulty: 'Easy',
    ingredients: [
      '1 ladle fermented dosa batter (~90g)',
      '1/2 tsp oil or ghee for roasting',
      '2 tbsp light coconut or mint-coriander chutney',
    ],
    instructions: [
      'Heat a cast-iron or non-stick tawa until a drop of water sizzles and evaporates.',
      'Pour a ladle of batter in the center and spiral outward thinly in circular motions.',
      'Drizzle 1/2 tsp oil along the edges and cook on medium heat until crisp and golden brown.',
      'Roll neatly and serve immediately with chutney.',
    ],
    healthTip: 'Swap coconut chutney for sambar + mint chutney to cut extra saturated fat.',
  },
  'moong-dal-chilla': {
    prepTimeMin: 15,
    cookTimeMin: 10,
    difficulty: 'Easy',
    ingredients: [
      '50g yellow moong dal (soaked 2 hours)',
      '1/2 inch ginger, 1 green chilli, handful spinach or coriander',
      '2 tbsp finely chopped onion & tomato',
      '1 tsp oil for cooking, cumin, turmeric, salt',
    ],
    instructions: [
      'Blend soaked moong dal with ginger, chilli, and a little water into a smooth pouring batter.',
      'Stir in turmeric, cumin, salt, and finely chopped veggies.',
      'Spread a ladle of batter onto a warm lightly greased tawa into a thin pancake.',
      'Cook 2–3 minutes per side until crisp golden spots appear; serve with mint chutney.',
    ],
    healthTip: 'One of the best high-protein, high-fiber vegetarian breakfasts—zero refined flour.',
  },
  'besan-chilla': {
    prepTimeMin: 8,
    cookTimeMin: 10,
    difficulty: 'Easy',
    ingredients: [
      '55g besan (chickpea flour)',
      'Water to make smooth batter',
      'Finely chopped onion, tomato, capsicum, coriander',
      '1/4 tsp ajwain, turmeric, chilli powder, salt, 1 tsp oil',
    ],
    instructions: [
      'Whisk besan, spices, salt, and water into a lump-free medium batter; fold in chopped veggies.',
      'Heat a non-stick tawa and brush lightly with oil.',
      'Pour half the batter, spread evenly, and cook covered on medium-low for 2–3 minutes.',
      'Flip, drizzle a tiny drop of oil, and cook until crisp. Repeat for the second chilla.',
    ],
    healthTip: 'Add 30g grated paneer on top while cooking to push protein above 18g.',
  },
  'oats-yogurt-bowl': {
    prepTimeMin: 5,
    cookTimeMin: 0,
    difficulty: 'Easy',
    ingredients: [
      '40g rolled oats',
      '150g plain Greek yogurt or thick hung curd',
      '60g mixed berries or sliced banana',
      '1 tsp chia seeds & 5 chopped almonds',
      'Dash of cinnamon',
    ],
    instructions: [
      'Spoon Greek yogurt into a chilled bowl and stir in cinnamon (and optional splash of milk to loosen).',
      'Fold in rolled oats and chia seeds—soak overnight in the fridge for creamy texture or enjoy immediately.',
      'Top generously with fresh berries and chopped almonds right before serving.',
    ],
    healthTip: 'Zero cooking required, great for busy mornings with 18g protein and 6g+ fiber.',
  },
  'boiled-eggs': {
    prepTimeMin: 2,
    cookTimeMin: 9,
    difficulty: 'Easy',
    ingredients: [
      '2 large eggs',
      'Water to cover',
      'Pinch of black pepper & roasted cumin salt',
    ],
    instructions: [
      'Bring a small pot of water to a gentle boil and carefully lower eggs in with a spoon.',
      'Simmer 7 minutes for jammy yolks or 9 minutes for firm hard-boiled eggs.',
      'Transfer straight into cold water for 2 minutes, peel, slice, and season with pepper.',
    ],
    healthTip: 'Complete protein with all essential amino acids plus vitamin D and choline.',
  },
  'egg-bhurji': {
    prepTimeMin: 6,
    cookTimeMin: 7,
    difficulty: 'Easy',
    ingredients: [
      '2 large eggs, whisked',
      '1/2 small onion, 1/2 tomato, 1 green chilli, coriander',
      '1 tsp oil or butter',
      '1/4 tsp turmeric, red chilli, black pepper, salt',
    ],
    instructions: [
      'Heat oil in a skillet, sauté onion and green chilli for 2 minutes, then add tomato and spices.',
      'Pour in whisked eggs and gently stir on medium-low heat so soft curds form.',
      'Remove from heat while still slightly glossy and top with chopped coriander.',
    ],
    healthTip: 'Add 2 extra egg whites to double protein for only 34 extra calories.',
  },
  upma: {
    prepTimeMin: 8,
    cookTimeMin: 12,
    difficulty: 'Easy',
    ingredients: [
      '45g semolina (rava / sooji)',
      '1/2 onion, carrot, green peas, curry leaves',
      '1 tsp oil, 1/2 tsp mustard seeds, 1/2 tsp urad dal',
      '140 ml hot water, salt, lemon juice',
    ],
    instructions: [
      'Dry roast rava in a pan for 3–4 minutes until fragrant (avoid browning) and set aside.',
      'In the same pan, heat oil, crackle mustard seeds and urad dal, then sauté veggies and curry leaves.',
      'Pour hot water and salt; bring to a rolling boil.',
      'Slowly stream in roasted rava while stirring continuously to prevent lumps; cover 3 minutes on low.',
    ],
    healthTip: 'Use whole wheat daliya or oats instead of rava for extra fiber on cut days.',
  },

  // === Snacks ===
  'roasted-makhana': {
    prepTimeMin: 2,
    cookTimeMin: 7,
    difficulty: 'Easy',
    ingredients: [
      '30g fox nuts (makhana)',
      '1/2 tsp ghee or olive oil spray',
      'Pinch of turmeric, chaat masala, roasted cumin, black salt',
    ],
    instructions: [
      'Heat a heavy pan on low flame and dry-roast makhana for 5–6 minutes, tossing often, until crisp.',
      'Add 1/2 tsp ghee and immediately sprinkle turmeric, cumin, chaat masala, and black salt.',
      'Toss well for 30 seconds, let cool completely to stay crunchy, and store airtight.',
    ],
    healthTip: 'Replaces greasy chips with a crisp ~108 kcal snack ideal for 5 PM cravings.',
  },
  'roasted-chana': {
    prepTimeMin: 2,
    cookTimeMin: 0,
    difficulty: 'Easy',
    ingredients: [
      '35g dry roasted chana (Bengal gram)',
      'Optional: finely chopped onion, tomato, lemon squeeze & chaat masala',
    ],
    instructions: [
      'Measure a crisp handful (35g) of dry roasted chana into a bowl.',
      'For a quick chaat twist, toss with diced onion, tomato, coriander, lemon juice, and chaat masala.',
      'Enjoy right away so the chana stays crunchy.',
    ],
    healthTip: 'Portable plant protein + fiber snack—keep a small jar at your desk.',
  },
  'peanut-butter-toast': {
    prepTimeMin: 2,
    cookTimeMin: 2,
    difficulty: 'Easy',
    ingredients: [
      '1 slice 100% whole wheat bread',
      '1 tbsp unsweetened natural peanut butter',
      'Optional: 3–4 thin banana slices & pinch of cinnamon',
    ],
    instructions: [
      'Toast whole wheat bread until crisp and golden.',
      'Spread 1 level tbsp natural peanut butter evenly while warm.',
      'Top with optional cinnamon or thin fruit slices if your budget allows.',
    ],
    healthTip: 'Great 45 minutes before strength training for steady energy without heaviness.',
  },

  // === Sides & Salads ===
  'mix-veg-sabzi': {
    prepTimeMin: 12,
    cookTimeMin: 15,
    difficulty: 'Easy',
    ingredients: [
      '140g mixed carrot, beans, cauliflower, and green peas',
      '1 tsp oil',
      '1/2 tsp cumin seeds, turmeric, coriander powder, garam masala, salt',
    ],
    instructions: [
      'Chop vegetables into bite-sized even pieces so they finish cooking together.',
      'Heat oil in a kadhai, crackle cumin seeds, add vegetables, turmeric, and salt.',
      'Cover and cook on medium-low heat for 10–12 minutes, stirring once halfway until tender-crisp.',
      'Uncover, sprinkle coriander powder and garam masala, and toss on high for 1 minute.',
    ],
    healthTip: 'Adds massive plate volume and micronutrients for barely 112 kcal.',
  },
  'sprouts-salad': {
    prepTimeMin: 10,
    cookTimeMin: 0,
    difficulty: 'Easy',
    ingredients: [
      '90g sprouted green moong (lightly steamed 3 min if preferred)',
      '60g finely diced cucumber, tomato, and onion',
      '1 tbsp lemon juice, chaat masala, roasted cumin, salt, fresh coriander',
    ],
    instructions: [
      'Rinse fresh moong sprouts thoroughly (steam briefly if you prefer softer digestibility).',
      'Combine sprouts with diced cucumber, tomato, and onion in a mixing bowl.',
      'Dress with lemon juice, chaat masala, cumin, salt, and fresh coriander; toss well.',
    ],
    healthTip: 'Almost 9g protein and 6g fiber for only 118 kcal—amazing volume food for fat loss.',
  },
  'kachumber-salad': {
    prepTimeMin: 5,
    cookTimeMin: 0,
    difficulty: 'Easy',
    ingredients: [
      '60g cucumber, diced',
      '40g ripe tomato, diced',
      '20g red onion, finely chopped',
      'Lemon juice, black salt, roasted cumin, fresh coriander',
    ],
    instructions: [
      'Dice cucumber, tomato, and onion into crisp uniform cubes.',
      'Chill briefly in the fridge for extra crunch.',
      'Toss with lemon juice, black salt, and coriander just before serving so it stays crisp.',
    ],
    healthTip: 'Eat a bowl of kachumber 5 minutes before lunch to naturally improve satiety and glucose balance.',
  },

  // === Fruits & Nuts ===
  'banana-medium': {
    prepTimeMin: 1,
    cookTimeMin: 0,
    difficulty: 'Easy',
    ingredients: ['1 medium ripe banana (~118g)'],
    instructions: [
      'Peel and enjoy whole, or slice over oats, Greek yogurt, or whole wheat toast.',
      'Choose slightly yellow-green bananas for lower sugar release or spotted bananas pre-workout.',
    ],
    healthTip: 'Quick natural potassium and carbs—best timed before or after exercise.',
  },
  'apple-medium': {
    prepTimeMin: 2,
    cookTimeMin: 0,
    difficulty: 'Easy',
    ingredients: ['1 medium crisp apple (~160g)', 'Optional: pinch of cinnamon or chaat masala'],
    instructions: [
      'Wash the apple thoroughly under running water—keep the peel on for maximum pectin fiber.',
      'Core and slice into wedges; optionally dust with cinnamon.',
    ],
    healthTip: 'High pectin fiber helps control afternoon hunger better than fruit juice.',
  },
  'almonds-soaked': {
    prepTimeMin: 5,
    cookTimeMin: 0,
    difficulty: 'Easy',
    ingredients: ['10 raw almonds (12g)', 'Bowl of clean drinking water for soaking'],
    instructions: [
      'Soak 10 almonds in clean drinking water overnight (or at least 6 hours).',
      'Drain water, slip off the softened brown skins, and enjoy in the morning or mid-morning.',
    ],
    healthTip: 'Healthy monounsaturated fats and vitamin E—measure portions since nuts are calorie-dense.',
  },

  // === Dairy & Drinks ===
  'plain-curd': {
    prepTimeMin: 1,
    cookTimeMin: 0,
    difficulty: 'Easy',
    ingredients: ['120g chilled low-fat plain curd (dahi)', 'Optional: pinch of roasted cumin & black salt'],
    instructions: [
      'Whisk curd gently until creamy in a katori.',
      'Serve plain alongside parathas/dal-rice or dust with roasted jeera and mint.',
    ],
    healthTip: 'Natural probiotics support digestion—skip sweetened flavoured yogurts.',
  },
  'masala-buttermilk': {
    prepTimeMin: 3,
    cookTimeMin: 0,
    difficulty: 'Easy',
    ingredients: [
      '60g plain curd',
      '190 ml chilled water',
      '1/4 tsp roasted cumin powder, black salt, grated ginger, fresh mint/coriander',
    ],
    instructions: [
      'Blend curd and chilled water with a whisk or blender until light and frothy.',
      'Stir in roasted cumin, black salt, finely grated ginger, and chopped mint.',
      'Serve cold in a tall glass right after lunch.',
    ],
    healthTip: 'Hydrating 48 kcal cooler that replaces sugary sodas and aids post-meal digestion.',
  },
  'masala-chai-light': {
    prepTimeMin: 3,
    cookTimeMin: 6,
    difficulty: 'Easy',
    ingredients: [
      '100 ml water',
      '50 ml low-fat/toned milk',
      '1 tsp loose black tea leaves',
      'Crushed fresh ginger, 1 green cardamom pod, 1/2 tsp sugar (or zero-cal sweetener)',
    ],
    instructions: [
      'Bring water, crushed ginger, and cardamom to a boil for 2 minutes to release aroma.',
      'Add tea leaves and simmer 2 minutes until rich amber colour.',
      'Pour in milk and simmer 1–2 minutes until it rises once; strain into a cup and sweeten lightly.',
    ],
    healthTip: 'Capping sugar at 1/2 tsp saves ~50 kcal per cup—adds up to 1,500+ kcal a month.',
  },
  'whey-protein-scoop': {
    prepTimeMin: 2,
    cookTimeMin: 0,
    difficulty: 'Easy',
    ingredients: ['1 scoop (32g) whey protein powder', '250 ml chilled water', 'Optional: 2 ice cubes'],
    instructions: [
      'Add chilled water to a shaker bottle first (prevents clumping at the bottom).',
      'Add 1 level scoop of whey protein and ice cubes if desired.',
      'Close tightly and shake vigorously for 15–20 seconds until completely smooth.',
    ],
    healthTip: 'Easiest way to hit daily protein goals when vegetarian meals fall short.',
  },
};

export function parseJsonStringArray(raw: string | null | undefined): string[] {
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed)
      ? parsed.map((v) => String(v).trim()).filter(Boolean)
      : [];
  } catch {
    return [];
  }
}

export function buildDefaultRecipeForCustomFood(item: FoodCatalogItem): RecipeDetail {
  return {
    prepTimeMin: 10,
    cookTimeMin: 15,
    difficulty: 'Easy',
    ingredients: [`${item.servingLabel} of ${item.name}`, 'Seasoning and herbs to taste'],
    instructions: [
      `Prepare fresh ingredients for ${item.name}.`,
      `Cook gently using minimal oil to preserve protein (${item.proteinG}g) and fiber (${item.fiberG}g).`,
      `Portion carefully (${item.servingLabel}) to match ~${item.calories} kcal per serving.`,
    ],
    healthTip: `Balanced ${item.category.toLowerCase()} option with ${item.proteinG}g protein per serving.`,
  };
}

function normalizeCustomMeal(item: ProMealItem): ProMealItem {
  const fallback = buildDefaultRecipeForCustomFood(item);
  return {
    ...item,
    prepTimeMin: item.prepTimeMin > 0 ? item.prepTimeMin : fallback.prepTimeMin,
    cookTimeMin: item.cookTimeMin >= 0 ? item.cookTimeMin : fallback.cookTimeMin,
    difficulty: item.difficulty || 'Easy',
    ingredients: item.ingredients.length > 0 ? item.ingredients : fallback.ingredients,
    instructions: item.instructions.length > 0 ? item.instructions : fallback.instructions,
    healthTip: item.healthTip.trim() || fallback.healthTip,
  };
}

function getBuiltInMeals(): ProMealItem[] {
  return FOOD_CATALOG.map((item) => {
    const recipe = BUILT_IN_RECIPES[item.id] ?? buildDefaultRecipeForCustomFood(item);
    return {
      ...item,
      ...recipe,
      isCustom: false,
      isEdited: false,
      isHidden: false,
      sourceKey: null,
    };
  });
}

export function buildAdminCatalogList(dbMeals: ProMealItem[]): ProMealItem[] {
  const overrideMap = new Map<string, ProMealItem>();
  const customMeals: ProMealItem[] = [];

  for (const meal of dbMeals) {
    if (meal.sourceKey) {
      overrideMap.set(meal.sourceKey, meal);
    } else {
      customMeals.push({
        ...normalizeCustomMeal(meal),
        isCustom: true,
        isEdited: false,
        isHidden: Boolean(meal.isHidden),
        sourceKey: null,
      });
    }
  }

  const builtIns: ProMealItem[] = getBuiltInMeals().map((base) => {
    const override = overrideMap.get(base.id);
    if (!override) return base;
    const normalized = normalizeCustomMeal(override);
    return {
      ...normalized,
      id: base.id, // keep stable built-in ID across Food Search & Pro Meals
      sourceKey: base.id,
      isCustom: false,
      isEdited: true,
      isHidden: Boolean(override.isHidden),
    };
  });

  return [...customMeals, ...builtIns];
}

export function buildProMealList(dbMeals: ProMealItem[]): ProMealItem[] {
  return buildAdminCatalogList(dbMeals).filter((meal) => !meal.isHidden);
}

export function toFoodCatalogItems(meals: ProMealItem[]): FoodCatalogItem[] {
  return meals.map((m) => ({
    id: m.id,
    name: m.name,
    category: m.category,
    servingLabel: m.servingLabel,
    calories: m.calories,
    proteinG: m.proteinG,
    carbsG: m.carbsG,
    fatG: m.fatG,
    fiberG: m.fiberG,
    diet: m.diet,
    ...(m.popular ? { popular: true } : {}),
  }));
}
