import {
  AppSettings,
  DailyGoalItem,
  DailyLog,
  ExerciseLibraryItem,
  WorkoutTemplate,
} from "@/types/fitness";
import { getTodayKey, makeId, shiftDateKey } from "@/lib/date";

export const DEFAULT_SETTINGS: AppSettings = {
  userName: "Phong",
  calorieTarget: 2200,
  proteinTarget: 150,
  carbsTarget: 230,
  fatTarget: 65,
  waterTargetMl: 2500,
  geminiApiKey: "",
  geminiModel: "gemini-2.5-flash",
};

export const GEMINI_MODELS = [
  {
    id: "gemini-4-neon",
    label: "Gemini 4 Neon",
    desc: "Suy luận sâu & tốc độ cân bằng (cần gói API trả phí)",
  },
  {
    id: "gemini-4-carbon",
    label: "Gemini 4 Carbon",
    desc: "Model mạnh nhất cho phân tích phức tạp (gói trả phí)",
  },
  {
    id: "gemini-4-argon",
    label: "Gemini 4 Argon",
    desc: "Suy luận frontier hiệu quả (tùy tier API key)",
  },
  {
    id: "gemini-helium",
    label: "Gemini Helium (Nhanh)",
    desc: "Nhanh, nhẹ, dùng tốt cho phân tích ảnh & chat hằng ngày",
  },
  {
    id: "gemini-2.5-flash",
    label: "Gemini 2.5 Flash",
    desc: "Phổ thông, nhanh, phân tích ảnh món ăn tốt",
  },
  {
    id: "gemini-2.5-pro",
    label: "Gemini 2.5 Pro",
    desc: "Suy luận sâu, phù hợp tư vấn giáo án chi tiết",
  },
  {
    id: "gemini-2.0-flash",
    label: "Gemini 2.0 Flash",
    desc: "Phiên bản ổn định, phản hồi nhanh",
  },
];

export const EXERCISE_LIBRARY: ExerciseLibraryItem[] = [
  // Ngực
  { name: "Bench Press (Đẩy ngực ngang)", muscleGroup: "chest" },
  { name: "Incline Dumbbell Press (Đẩy ngực trên tạ đơn)", muscleGroup: "chest" },
  { name: "Dumbbell Fly (Ép ngực tạ đơn)", muscleGroup: "chest" },
  { name: "Cable Crossover (Ép ngực cáp)", muscleGroup: "chest" },
  { name: "Chest Press Machine (Máy đẩy ngực)", muscleGroup: "chest" },
  { name: "Push Up (Hít đất)", muscleGroup: "chest" },
  { name: "Dips (Xà kép ngực)", muscleGroup: "chest" },
  // Lưng
  { name: "Deadlift (Kéo tạ đòn)", muscleGroup: "back" },
  { name: "Pull Up (Kéo xà đơn)", muscleGroup: "back" },
  { name: "Lat Pulldown (Kéo xô máy)", muscleGroup: "back" },
  { name: "Barbell Row (Chèo tạ đòn)", muscleGroup: "back" },
  { name: "Seated Cable Row (Kéo cáp ngồi)", muscleGroup: "back" },
  { name: "Single-Arm Dumbbell Row (Chèo tạ đơn 1 tay)", muscleGroup: "back" },
  { name: "Face Pull (Kéo dây sau vai/lưng trên)", muscleGroup: "back" },
  // Chân
  { name: "Barbell Squat (Gánh tạ đòn)", muscleGroup: "legs" },
  { name: "Leg Press (Đạp chân máy)", muscleGroup: "legs" },
  { name: "Romanian Deadlift (RDL đùi sau)", muscleGroup: "legs" },
  { name: "Bulgarian Split Squat", muscleGroup: "legs" },
  { name: "Leg Extension (Đá đùi trước)", muscleGroup: "legs" },
  { name: "Leg Curl (Móc đùi sau)", muscleGroup: "legs" },
  { name: "Walking Lunges (Bước chùng chân)", muscleGroup: "legs" },
  { name: "Calf Raise (Nhón bắp chân)", muscleGroup: "legs" },
  // Vai
  { name: "Overhead Press (Đẩy vai đứng)", muscleGroup: "shoulders" },
  { name: "Dumbbell Shoulder Press (Đẩy vai ngồi tạ đơn)", muscleGroup: "shoulders" },
  { name: "Lateral Raise (Bay vai ngang)", muscleGroup: "shoulders" },
  { name: "Rear Delt Fly (Bay vai sau)", muscleGroup: "shoulders" },
  { name: "Arnold Press", muscleGroup: "shoulders" },
  // Tay
  { name: "Barbell Bicep Curl (Cuốn tay trước tạ đòn)", muscleGroup: "arms" },
  { name: "Incline Dumbbell Curl (Cuốn tay trước ghế dốc)", muscleGroup: "arms" },
  { name: "Hammer Curl (Cuốn búa)", muscleGroup: "arms" },
  { name: "Tricep Rope Pushdown (Đẩy tay sau dây thừng)", muscleGroup: "arms" },
  { name: "Overhead Tricep Extension (Duỗi tay sau qua đầu)", muscleGroup: "arms" },
  { name: "EZ-Bar Skull Crusher", muscleGroup: "arms" },
  // Bụng / Core
  { name: "Plank", muscleGroup: "core" },
  { name: "Hanging Leg Raise (Đá chân treo xà)", muscleGroup: "core" },
  { name: "Cable Crunch (Gập bụng cáp)", muscleGroup: "core" },
  { name: "Ab Wheel Rollout (Con lăn bụng)", muscleGroup: "core" },
  // Cardio
  { name: "Incline Treadmill Walk (Đi bộ dốc)", muscleGroup: "cardio" },
  { name: "Running (Chạy bộ)", muscleGroup: "cardio" },
  { name: "Cycling (Đạp xe)", muscleGroup: "cardio" },
  { name: "Jump Rope (Nhảy dây)", muscleGroup: "cardio" },
];

export const DEFAULT_TEMPLATES: WorkoutTemplate[] = [
  {
    id: "tpl_push",
    name: "Push (Đẩy)",
    description: "Ngực, vai trước/ngang & tay sau",
    tag: "PPL",
    exercises: [
      { name: "Bench Press (Đẩy ngực ngang)", muscleGroup: "chest", defaultSets: 4, defaultReps: 8, defaultWeight: 60 },
      { name: "Incline Dumbbell Press (Đẩy ngực trên tạ đơn)", muscleGroup: "chest", defaultSets: 3, defaultReps: 10, defaultWeight: 20 },
      { name: "Dumbbell Shoulder Press (Đẩy vai ngồi tạ đơn)", muscleGroup: "shoulders", defaultSets: 3, defaultReps: 10, defaultWeight: 16 },
      { name: "Lateral Raise (Bay vai ngang)", muscleGroup: "shoulders", defaultSets: 4, defaultReps: 15, defaultWeight: 8 },
      { name: "Tricep Rope Pushdown (Đẩy tay sau dây thừng)", muscleGroup: "arms", defaultSets: 3, defaultReps: 12, defaultWeight: 25 },
    ],
  },
  {
    id: "tpl_pull",
    name: "Pull (Kéo)",
    description: "Lưng xô, vai sau & tay trước",
    tag: "PPL",
    exercises: [
      { name: "Lat Pulldown (Kéo xô máy)", muscleGroup: "back", defaultSets: 4, defaultReps: 10, defaultWeight: 50 },
      { name: "Seated Cable Row (Kéo cáp ngồi)", muscleGroup: "back", defaultSets: 4, defaultReps: 10, defaultWeight: 45 },
      { name: "Single-Arm Dumbbell Row (Chèo tạ đơn 1 tay)", muscleGroup: "back", defaultSets: 3, defaultReps: 12, defaultWeight: 22 },
      { name: "Face Pull (Kéo dây sau vai/lưng trên)", muscleGroup: "shoulders", defaultSets: 3, defaultReps: 15, defaultWeight: 18 },
      { name: "Hammer Curl (Cuốn búa)", muscleGroup: "arms", defaultSets: 3, defaultReps: 12, defaultWeight: 12 },
    ],
  },
  {
    id: "tpl_legs",
    name: "Legs (Chân)",
    description: "Đùi trước, đùi sau, mông & bắp chân",
    tag: "PPL",
    exercises: [
      { name: "Barbell Squat (Gánh tạ đòn)", muscleGroup: "legs", defaultSets: 4, defaultReps: 8, defaultWeight: 70 },
      { name: "Romanian Deadlift (RDL đùi sau)", muscleGroup: "legs", defaultSets: 3, defaultReps: 10, defaultWeight: 60 },
      { name: "Leg Press (Đạp chân máy)", muscleGroup: "legs", defaultSets: 3, defaultReps: 12, defaultWeight: 100 },
      { name: "Leg Extension (Đá đùi trước)", muscleGroup: "legs", defaultSets: 3, defaultReps: 15, defaultWeight: 35 },
      { name: "Calf Raise (Nhón bắp chân)", muscleGroup: "legs", defaultSets: 4, defaultReps: 15, defaultWeight: 40 },
    ],
  },
  {
    id: "tpl_upper",
    name: "Upper Body",
    description: "Thân trên toàn diện (ngực, lưng, vai, tay)",
    tag: "UL",
    exercises: [
      { name: "Bench Press (Đẩy ngực ngang)", muscleGroup: "chest", defaultSets: 3, defaultReps: 8, defaultWeight: 60 },
      { name: "Lat Pulldown (Kéo xô máy)", muscleGroup: "back", defaultSets: 3, defaultReps: 10, defaultWeight: 50 },
      { name: "Overhead Press (Đẩy vai đứng)", muscleGroup: "shoulders", defaultSets: 3, defaultReps: 8, defaultWeight: 35 },
      { name: "Seated Cable Row (Kéo cáp ngồi)", muscleGroup: "back", defaultSets: 3, defaultReps: 12, defaultWeight: 45 },
      { name: "Barbell Bicep Curl (Cuốn tay trước tạ đòn)", muscleGroup: "arms", defaultSets: 3, defaultReps: 12, defaultWeight: 25 },
    ],
  },
  {
    id: "tpl_lower",
    name: "Lower Body",
    description: "Chân, mông & cơ bụng core",
    tag: "UL",
    exercises: [
      { name: "Barbell Squat (Gánh tạ đòn)", muscleGroup: "legs", defaultSets: 4, defaultReps: 8, defaultWeight: 70 },
      { name: "Leg Curl (Móc đùi sau)", muscleGroup: "legs", defaultSets: 3, defaultReps: 12, defaultWeight: 35 },
      { name: "Bulgarian Split Squat", muscleGroup: "legs", defaultSets: 3, defaultReps: 10, defaultWeight: 12 },
      { name: "Hanging Leg Raise (Đá chân treo xà)", muscleGroup: "core", defaultSets: 3, defaultReps: 12, defaultWeight: 0 },
    ],
  },
];

export function createEmptyDailyLog(date: string): DailyLog {
  const defaultGoals: DailyGoalItem[] =
    date === getTodayKey()
      ? [
          { id: makeId("goal"), title: "Uống đủ 2.5L nước", completed: false },
          { id: makeId("goal"), title: "Hoàn thành buổi tập gym hôm nay", completed: false },
          { id: makeId("goal"), title: "Đạt mục tiêu Protein (đạm)", completed: false },
        ]
      : [];

  return {
    date,
    workouts: [],
    meals: [],
    goals: defaultGoals,
    waterMl: 0,
  };
}

export function generateDemoWeekLogs(): DailyLog[] {
  const today = getTodayKey();
  const sampleDays = [
    {
      offset: -6,
      kcal: 2150,
      p: 148,
      c: 225,
      f: 62,
      water: 2500,
      meals: [
        { type: "breakfast" as const, name: "Phở bò tái chín", kcal: 480, p: 28, c: 58, f: 14 },
        { type: "lunch" as const, name: "Cơm ức gà nướng & bông cải", kcal: 680, p: 52, c: 76, f: 16 },
        { type: "snack" as const, name: "Whey Protein + 1 quả chuối", kcal: 230, p: 26, c: 28, f: 2 },
        { type: "dinner" as const, name: "Cơm cá hồi áp chảo & salad", kcal: 760, p: 42, c: 63, f: 30 },
      ],
      workouts: [
        { name: "Bench Press (Đẩy ngực ngang)", group: "chest" as const, sets: [[55, 10], [60, 8], [60, 8], [60, 7]] },
        { name: "Lateral Raise (Bay vai ngang)", group: "shoulders" as const, sets: [[8, 15], [8, 15], [8, 12]] },
      ],
    },
    {
      offset: -5,
      kcal: 2320,
      p: 155,
      c: 245,
      f: 68,
      water: 2250,
      meals: [
        { type: "breakfast" as const, name: "Bánh mì ốp la 2 trứng", kcal: 450, p: 22, c: 48, f: 18 },
        { type: "lunch" as const, name: "Bún bò Huế ít béo", kcal: 620, p: 36, c: 75, f: 16 },
        { type: "dinner" as const, name: "Cơm thịt bò xào & canh rau", kcal: 820, p: 55, c: 82, f: 24 },
        { type: "snack" as const, name: "Sữa chua Hy Lạp & hạt", kcal: 430, p: 42, c: 40, f: 10 },
      ],
      workouts: [
        { name: "Lat Pulldown (Kéo xô máy)", group: "back" as const, sets: [[45, 12], [50, 10], [50, 10], [55, 8]] },
        { name: "Hammer Curl (Cuốn búa)", group: "arms" as const, sets: [[10, 12], [12, 10], [12, 10]] },
      ],
    },
    {
      offset: -4,
      kcal: 1980,
      p: 140,
      c: 205,
      f: 58,
      water: 2750,
      meals: [
        { type: "breakfast" as const, name: "Yến mạch + sữa tươi + chuối", kcal: 420, p: 18, c: 62, f: 9 },
        { type: "lunch" as const, name: "Cơm tấm sườn nướng (ít mỡ)", kcal: 760, p: 44, c: 85, f: 24 },
        { type: "dinner" as const, name: "Salad ức gà trứng luộc", kcal: 800, p: 78, c: 58, f: 25 },
      ],
      workouts: [],
    },
    {
      offset: -3,
      kcal: 2240,
      p: 158,
      c: 230,
      f: 64,
      water: 2500,
      meals: [
        { type: "breakfast" as const, name: "Xôi gà xé + trứng", kcal: 510, p: 30, c: 64, f: 14 },
        { type: "lunch" as const, name: "Cơm cá thu kho & rau luộc", kcal: 720, p: 48, c: 78, f: 22 },
        { type: "dinner" as const, name: "Bò áp chảo & khoai lang", kcal: 780, p: 54, c: 64, f: 26 },
        { type: "snack" as const, name: "Whey Protein Isolate", kcal: 230, p: 26, c: 24, f: 2 },
      ],
      workouts: [
        { name: "Barbell Squat (Gánh tạ đòn)", group: "legs" as const, sets: [[60, 10], [70, 8], [70, 8], [75, 6]] },
        { name: "Leg Press (Đạp chân máy)", group: "legs" as const, sets: [[90, 12], [100, 12], [110, 10]] },
      ],
    },
    {
      offset: -2,
      kcal: 2180,
      p: 152,
      c: 220,
      f: 65,
      water: 2500,
      meals: [
        { type: "breakfast" as const, name: "Trứng bác 3 quả & bánh mì đen", kcal: 460, p: 26, c: 38, f: 20 },
        { type: "lunch" as const, name: "Cơm gà luộc & cải thìa", kcal: 740, p: 56, c: 82, f: 18 },
        { type: "dinner" as const, name: "Mì Ý bò bằm", kcal: 760, p: 44, c: 78, f: 24 },
        { type: "snack" as const, name: "Whey Protein", kcal: 220, p: 26, c: 22, f: 3 },
      ],
      workouts: [
        { name: "Bench Press (Đẩy ngực ngang)", group: "chest" as const, sets: [[60, 10], [62.5, 8], [65, 6], [62.5, 8]] },
        { name: "Tricep Rope Pushdown (Đẩy tay sau dây thừng)", group: "arms" as const, sets: [[22.5, 12], [25, 12], [25, 10]] },
      ],
    },
    {
      offset: -1,
      kcal: 2410,
      p: 162,
      c: 255,
      f: 70,
      water: 2000,
      meals: [
        { type: "breakfast" as const, name: "Bún thịt nướng", kcal: 540, p: 32, c: 68, f: 16 },
        { type: "lunch" as const, name: "Cơm bò lúc lắc", kcal: 810, p: 52, c: 82, f: 28 },
        { type: "dinner" as const, name: "Lẩu gà nấm (phần 1 người)", kcal: 820, p: 52, c: 80, f: 24 },
        { type: "snack" as const, name: "Whey + sữa", kcal: 240, p: 26, c: 25, f: 2 },
      ],
      workouts: [
        { name: "Lat Pulldown (Kéo xô máy)", group: "back" as const, sets: [[50, 12], [55, 10], [55, 10], [57.5, 8]] },
        { name: "Seated Cable Row (Kéo cáp ngồi)", group: "back" as const, sets: [[45, 12], [50, 10], [50, 10]] },
      ],
    },
    {
      offset: 0,
      kcal: 1180,
      p: 86,
      c: 126,
      f: 34,
      water: 1250,
      meals: [
        { type: "breakfast" as const, name: "Phở gà ta (nhiều thịt)", kcal: 460, p: 34, c: 54, f: 12 },
        { type: "lunch" as const, name: "Cơm ức gà áp chảo & rau củ", kcal: 720, p: 52, c: 72, f: 22 },
      ],
      workouts: [
        { name: "Barbell Squat (Gánh tạ đòn)", group: "legs" as const, sets: [[70, 8], [75, 8], [75, 6]] },
      ],
    },
  ];

  return sampleDays.map((day) => {
    const date = shiftDateKey(today, day.offset);
    return {
      date,
      waterMl: day.water,
      goals: [
        { id: makeId("goal"), title: "Uống đủ 2.5L nước", completed: day.water >= 2500 },
        { id: makeId("goal"), title: "Hoàn thành buổi tập gym hôm nay", completed: day.workouts.length > 0 },
        { id: makeId("goal"), title: "Đạt mục tiêu Protein (đạm)", completed: day.p >= 145 },
      ],
      meals: day.meals.map((m, idx) => ({
        id: makeId("meal"),
        mealType: m.type,
        name: m.name,
        calories: m.kcal,
        protein: m.p,
        carbs: m.c,
        fat: m.f,
        timestamp: Date.now() - (6 - idx) * 3600_000,
      })),
      workouts: day.workouts.map((w) => ({
        id: makeId("ex"),
        name: w.name,
        muscleGroup: w.group,
        createdAt: Date.now(),
        sets: w.sets.map(([weight, reps]) => ({
          id: makeId("set"),
          weight,
          reps,
          completed: true,
        })),
      })),
    };
  });
}
