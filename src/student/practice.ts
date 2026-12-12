export type Question = {
  prompt: string;
  options: [string, string, string];
  correct: number;
  hint: string;
  why: string;
  graph?: string;
};
export type SetId = "fractions" | "graphs" | "geometry" | "osmosis";
type PracticeSet = {
  id: SetId;
  name: string;
  subject: string;
  summary: string;
  questions: Question[];
};
export const practiceSets: PracticeSet[] = [
  {
    id: "fractions",
    name: "Fraction sense",
    subject: "Mathematics",
    summary: "Compare parts of a whole and find equivalent fractions.",
    questions: [
      {
        prompt: "Which fraction covers the same amount as one half?",
        options: ["1/4", "2/4", "3/4"],
        correct: 1,
        hint: "Picture two equal pieces. Split each piece in half again.",
        why: "When you double both parts of 1/2, you get 2/4. The size of the share stays the same.",
      },
      {
        prompt:
          "A mango has eight equal slices. You eat two. What fraction did you eat?",
        options: ["2/8", "8/2", "2/6"],
        correct: 0,
        hint: "The bottom number counts all the slices.",
        why: "Two of the eight equal slices were eaten, so the fraction is 2/8.",
      },
      {
        prompt: "Which fraction is the largest?",
        options: ["1/4", "2/4", "3/4"],
        correct: 2,
        hint: "All three fractions use pieces of the same size.",
        why: "Three quarters contains more quarter-sized pieces than one or two quarters.",
      },
      {
        prompt: "A bottle is 3/4 full. How much more will fill it?",
        options: ["1/4", "2/4", "3/4"],
        correct: 0,
        hint: "A full bottle has four quarters.",
        why: "Four quarters minus three quarters leaves one quarter.",
      },
      {
        prompt:
          "Two friends each eat 1/3 of the same loaf. How much did they eat together?",
        options: ["2/6", "2/3", "1/6"],
        correct: 1,
        hint: "The size of each third stays the same when you count two of them.",
        why: "One third plus one third is two thirds of the loaf.",
      },
    ],
  },
  {
    id: "graphs",
    name: "Reading graphs",
    subject: "Mathematics",
    summary: "Read coordinates, compare values, and follow a trend.",
    questions: [
      {
        prompt: "At x = 2, what is the y-value on this line?",
        graph: "Graph y = 2x from 0 to 4",
        options: ["2", "4", "6"],
        correct: 1,
        hint: "Start at 2 on the horizontal axis and move up to the line.",
        why: "The line represents y = 2x. Twice 2 gives a y-value of 4.",
      },
      {
        prompt: "Which category has the greatest number of books?",
        graph: "Bar chart: Class A: 4, Class B: 7, Class C: 5",
        options: ["Class A", "Class B", "Class C"],
        correct: 1,
        hint: "Find the tallest bar.",
        why: "Class B has seven books, compared with four for Class A and five for Class C.",
      },
      {
        prompt:
          "In the point (3, 5), which number gives the horizontal position?",
        options: ["3", "5", "8"],
        correct: 0,
        hint: "Read coordinates in the order x, then y.",
        why: "The first coordinate is x. It places the point three units to the right of the origin.",
      },
      {
        prompt: "What happens to y as x increases on this graph?",
        graph: "Graph y = 4-x from 0 to 4",
        options: ["It increases.", "It stays the same.", "It decreases."],
        correct: 2,
        hint: "Follow the line from left to right.",
        why: "Each step to the right lowers the line by one unit.",
      },
      {
        prompt: "How many more books does Class C have than Class A?",
        graph: "Bar chart: Class A: 4, Class B: 7, Class C: 5",
        options: ["1", "4", "5"],
        correct: 0,
        hint: "Read the two bars and subtract the smaller value.",
        why: "Class C has five books. Five minus four is one.",
      },
    ],
  },
  {
    id: "geometry",
    name: "Shape & measure",
    subject: "Mathematics",
    summary: "Use sides, angles, and lengths to measure shapes.",
    questions: [
      {
        prompt: "How many sides does a hexagon have?",
        options: ["5", "6", "8"],
        correct: 1,
        hint: "Count around a honeycomb cell.",
        why: "A hexagon is a polygon with six sides.",
      },
      {
        prompt: "A square has sides of 3 cm. What is its perimeter?",
        options: ["6 cm", "9 cm", "12 cm"],
        correct: 2,
        hint: "Perimeter is the distance all the way around.",
        why: "Four sides of 3 cm give 3 + 3 + 3 + 3 = 12 cm.",
      },
      {
        prompt: "Which angle is a right angle?",
        options: ["45°", "90°", "180°"],
        correct: 1,
        hint: "Think of the corner of a rectangular notebook.",
        why: "A quarter turn measures 90°, which is a right angle.",
      },
      {
        prompt: "A rectangle is 4 cm long and 2 cm wide. What is its area?",
        options: ["8 cm²", "6 cm²", "12 cm²"],
        correct: 0,
        hint: "Count the unit squares in two rows of four.",
        why: "Area is length times width. Four times two is eight square centimetres.",
      },
      {
        prompt:
          "Three sides of a triangle measure 2, 3, and 4 metres. What is the perimeter?",
        options: ["6 m", "7 m", "9 m"],
        correct: 2,
        hint: "Add all three lengths.",
        why: "Two plus three plus four equals nine metres around the triangle.",
      },
    ],
  },
  {
    id: "osmosis",
    name: "Water & cells",
    subject: "Science",
    summary: "Predict how water moves through a membrane.",
    questions: [
      {
        prompt: "What moves across a membrane during osmosis?",
        options: ["Water", "Sand", "The whole cell"],
        correct: 0,
        hint: "Think of the liquid inside a cell.",
        why: "Osmosis is the net movement of water through a selectively permeable membrane.",
      },
      {
        prompt:
          "A membrane lets only water cross. Both sides start at equal pressure. Which side gains water?",
        options: [
          "The side with less dissolved salt",
          "The side with more dissolved salt",
          "Both sides always gain equally",
        ],
        correct: 1,
        hint: "Compare the concentrations of dissolved particles.",
        why: "Water tends to move toward the side with the higher concentration of dissolved salt.",
      },
      {
        prompt: "What usually happens to a raisin soaking in plain water?",
        options: ["It freezes.", "It shrinks.", "It swells."],
        correct: 2,
        hint: "The inside of the raisin contains dissolved sugars.",
        why: "Water enters the raisin, increasing its volume.",
      },
      {
        prompt: "At equal concentrations and pressure, how does water move?",
        options: [
          "It stops moving.",
          "It crosses both ways at the same average rate.",
          "It moves only left.",
        ],
        correct: 1,
        hint: "Balanced movement can still involve individual molecules crossing.",
        why: "Water moves in both directions with no overall change on either side.",
      },
      {
        prompt: "Why does a plant cell become firm when it gains water?",
        options: [
          "Its cell wall supports the pressure.",
          "Its salt turns solid.",
          "Its membrane disappears.",
        ],
        correct: 0,
        hint: "Think about the strong layer around a plant cell.",
        why: "Water entering the cell increases pressure against the cell wall, making the cell firm.",
      },
    ],
  },
];
