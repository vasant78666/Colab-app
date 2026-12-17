import type { NotebookDocument } from '../types/notebook';

export const CURRICULUM_NOTEBOOKS: NotebookDocument[] = [
  {
    id: 'lesson-01-python-basics',
    title: '01. Python Essentials for Data',
    category: 'curriculum',
    lessonNumber: 1,
    estimatedMinutes: 8,
    description: 'Lists, dictionaries, loops, and list comprehensions tailored for handling datasets on mobile.',
    updatedAt: 1765980000000,
    cells: [
      {
        id: 'l1-c1',
        cell_type: 'markdown',
        source:
          '# 01. Python Essentials for Data\n\nWelcome! Tap **Run** on any code cell below to execute real Python 3 right on your phone.\n\nIn this lesson you will:\n- Store daily metrics in a Python `list` and `dict`\n- Summarize numbers with `sum()`, `len()`, `min()`, and `max()`\n- Filter records using a concise list comprehension',
        execution_count: null,
        outputs: [],
      },
      {
        id: 'l1-c2',
        cell_type: 'code',
        source:
          '# Daily app downloads across 7 days\ndownloads = [120, 145, 98, 210, 185, 260, 310]\n\ntotal = sum(downloads)\naverage = total / len(downloads)\n\nprint(f"Total downloads: {total}")\nprint(f"Daily average: {average:.1f}")\nprint(f"Best day: {max(downloads)} | Lowest day: {min(downloads)}")',
        execution_count: null,
        outputs: [],
      },
      {
        id: 'l1-c3',
        cell_type: 'code',
        source:
          '# Dictionaries represent structured records (like JSON rows)\norders = [\n    {"city": "Mumbai", "amount": 499},\n    {"city": "Delhi", "amount": 1250},\n    {"city": "Mumbai", "amount": 850},\n    {"city": "Pune", "amount": 320},\n]\n\nhigh_value = [o["city"] for o in orders if o["amount"] >= 500]\nhigh_value',
        execution_count: null,
        outputs: [],
      },
      {
        id: 'l1-c4',
        cell_type: 'markdown',
        source:
          '### Try it yourself\nTap inside the cell below and use the **symbol shortcut bar** (`[`, `]`, `:`, `=`) to add a 5th order or calculate the sum of `orders` amounts.',
        execution_count: null,
        outputs: [],
      },
      {
        id: 'l1-c5',
        cell_type: 'code',
        source:
          '# Practice: compute total order revenue\ntotal_revenue = sum(item["amount"] for item in orders)\nprint(f"Total order revenue: {total_revenue}")',
        execution_count: null,
        outputs: [],
      },
    ],
  },
  {
    id: 'lesson-02-numpy-vectors',
    title: '02. NumPy Arrays & Vector Math',
    category: 'curriculum',
    lessonNumber: 2,
    estimatedMinutes: 10,
    description: 'Fast numerical arrays, vectorized arithmetic, slicing, and statistical aggregations.',
    updatedAt: 1765980000000,
    cells: [
      {
        id: 'l2-c1',
        cell_type: 'markdown',
        source:
          '# 02. NumPy Arrays & Vector Math\n\nNumPy (`np`) lets you perform math across thousands of values at once without writing `for` loops. Run the first cell to load `numpy` automatically.',
        execution_count: null,
        outputs: [],
      },
      {
        id: 'l2-c2',
        cell_type: 'code',
        source:
          'import numpy as np\n\nprices = np.array([29.99, 49.50, 15.00, 89.00, 24.50])\nquantities = np.array([4, 2, 10, 1, 5])\n\nline_totals = prices * quantities\nprint("Line totals:", line_totals)\nprint("Grand total:", round(line_totals.sum(), 2))\nprint("Mean price:", round(prices.mean(), 2))',
        execution_count: null,
        outputs: [],
      },
      {
        id: 'l2-c3',
        cell_type: 'code',
        source:
          '# Boolean filtering and percentiles\nscores = np.array([54, 72, 88, 91, 63, 79, 95, 68])\nhigh_scores = scores[scores >= 80]\n\nprint("Scores >= 80:", high_scores)\nprint("Median:", np.median(scores))\nprint("Std Dev:", round(np.std(scores), 2))',
        execution_count: null,
        outputs: [],
      },
    ],
  },
  {
    id: 'lesson-03-pandas-dataframes',
    title: '03. Pandas DataFrames & CSVs',
    category: 'curriculum',
    lessonNumber: 3,
    estimatedMinutes: 12,
    description: 'Load real CSV files, inspect rows, filter subsets, and aggregate sales by region.',
    updatedAt: 1765980000000,
    cells: [
      {
        id: 'l3-c1',
        cell_type: 'markdown',
        source:
          '# 03. Pandas DataFrames & CSV Analysis\n\nSample datasets are already preloaded in your local workspace (`datasets/sales_data.csv`). You can also inspect them in the **Terminal** tab with `head datasets/sales_data.csv`.',
        execution_count: null,
        outputs: [],
      },
      {
        id: 'l3-c2',
        cell_type: 'code',
        source:
          'import pandas as pd\n\ndf = pd.read_csv("datasets/sales_data.csv")\ndf.head(6)',
        execution_count: null,
        outputs: [],
      },
      {
        id: 'l3-c3',
        cell_type: 'code',
        source:
          '# Group revenue and units sold by region\nregional_summary = (\n    df.groupby("region", as_index=False)[["units_sold", "revenue"]]\n    .sum()\n    .sort_values("revenue", ascending=False)\n)\nregional_summary',
        execution_count: null,
        outputs: [],
      },
      {
        id: 'l3-c4',
        cell_type: 'code',
        source:
          '# Summary statistics for numeric columns\ndf[["units_sold", "unit_price", "revenue"]].describe().round(2)',
        execution_count: null,
        outputs: [],
      },
    ],
  },
  {
    id: 'lesson-04-data-cleaning',
    title: '04. Cleaning Messy Datasets',
    category: 'curriculum',
    lessonNumber: 4,
    estimatedMinutes: 12,
    description: 'Detect missing values, impute medians, derive calculated columns, and rank results.',
    updatedAt: 1765980000000,
    cells: [
      {
        id: 'l4-c1',
        cell_type: 'markdown',
        source:
          '# 04. Cleaning Messy Datasets\n\nReal-world CSVs almost always contain missing values (`NaN`). Let us inspect `datasets/student_scores.csv` and fix missing `study_hours`.',
        execution_count: null,
        outputs: [],
      },
      {
        id: 'l4-c2',
        cell_type: 'code',
        source:
          'import pandas as pd\n\nstudents = pd.read_csv("datasets/student_scores.csv")\nprint("Missing values per column:")\nprint(students.isna().sum())\nstudents',
        execution_count: null,
        outputs: [],
      },
      {
        id: 'l4-c3',
        cell_type: 'code',
        source:
          '# Fill missing study_hours with the column median and add avg_score\nmedian_hours = students["study_hours"].median()\nstudents["study_hours"] = students["study_hours"].fillna(median_hours)\nstudents["avg_score"] = ((students["math_score"] + students["python_score"]) / 2).round(1)\n\nstudents.sort_values("avg_score", ascending=False).head(5)',
        execution_count: null,
        outputs: [],
      },
    ],
  },
  {
    id: 'lesson-05-matplotlib-charts',
    title: '05. Matplotlib Charts on Mobile',
    category: 'curriculum',
    lessonNumber: 5,
    estimatedMinutes: 10,
    description: 'Generate crisp bar and line charts from Pandas DataFrames rendered inline inside cells.',
    updatedAt: 1765980000000,
    cells: [
      {
        id: 'l5-c1',
        cell_type: 'markdown',
        source:
          '# 05. Matplotlib Charts on Mobile\n\nVisualizing trends helps spot patterns quickly. PyPocket Colab captures `plt.show()` automatically and renders sharp figures inline.',
        execution_count: null,
        outputs: [],
      },
      {
        id: 'l5-c2',
        cell_type: 'code',
        source:
          'import pandas as pd\nimport matplotlib.pyplot as plt\n\nsales = pd.read_csv("datasets/sales_data.csv")\nby_cat = sales.groupby("category")["revenue"].sum().sort_values()\n\nfig, ax = plt.subplots(figsize=(6, 3.6))\nby_cat.plot(kind="barh", ax=ax, color=["#0f766e", "#0284c7", "#d97706"])\nax.set_title("Total Revenue by Product Category", fontweight="bold")\nax.set_xlabel("Revenue ($)")\nax.grid(axis="x", linestyle="--", alpha=0.4)\nplt.tight_layout()\nplt.show()',
        execution_count: null,
        outputs: [],
      },
      {
        id: 'l5-c3',
        cell_type: 'code',
        source:
          '# Compare monthly temperature trends across cities\nweather = pd.read_csv("datasets/weather_2026.csv")\npivot = weather.pivot(index="month", columns="city", values="avg_temp_c")\nmonths_order = ["Jan", "Feb", "Mar", "Apr", "May", "Jun"]\npivot = pivot.reindex(months_order)\n\nfig, ax = plt.subplots(figsize=(6, 3.6))\npivot.plot(marker="o", linewidth=2.2, ax=ax)\nax.set_title("2026 Monthly Temperature Comparison (C)", fontweight="bold")\nax.set_ylabel("Temperature (C)")\nax.grid(True, linestyle=":", alpha=0.5)\nplt.tight_layout()\nplt.show()',
        execution_count: null,
        outputs: [],
      },
    ],
  },
];

export function createBlankNotebook(title = 'Untitled Colab Notebook'): NotebookDocument {
  return {
    id: `nb-${crypto.randomUUID().slice(0, 8)}`,
    title,
    category: 'scratch',
    description: 'Custom Python data analysis notebook.',
    updatedAt: Date.now(),
    cells: [
      {
        id: crypto.randomUUID(),
        cell_type: 'markdown',
        source: `# ${title}\nUse the quick symbol bar below or switch to **Terminal** to inspect files in \`datasets/\`.`,
        execution_count: null,
        outputs: [],
      },
      {
        id: crypto.randomUUID(),
        cell_type: 'code',
        source: 'import pandas as pd\n\ndf = pd.read_csv("datasets/sales_data.csv")\ndf.head()',
        execution_count: null,
        outputs: [],
      },
    ],
  };
}
