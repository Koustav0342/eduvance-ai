# Research Methodology & Experiment Studio Protocol

## Research Questions
- **RQ1**: Can multi-agent coordination with human approval gates improve adaptability of personalized academic plans?
- **RQ2**: Does weighted historical PYQ scoring (frequency + recency + marks + confidence + student gap) improve preparation prioritization over raw question counts?
- **RQ3**: Does OR-Tools constraint-based scheduling reduce deadline conflicts and impossible workloads compared to static timetables?
- **RQ4**: Can a counterfactual Academic Digital Twin help students evaluate schedule trade-offs before committing?
- **RQ5**: Can consent-based `k`-threshold aggregation surface engineering workload trends while protecting individual privacy?

## Reproducible Experiment Suite
All experiments in `backend/app/services/ml_lab.py` use fixed random seed `42`, deterministic 75/25 train/test splits, and explicitly mark synthetic benchmark datasets (`is_synthetic = True`):
1. **Experiment A**: Static Timetable vs OR-Tools Constraint Planner (`feasibility_rate`, `conflict_rate`)
2. **Experiment B**: Simple PYQ Frequency vs Weighted PYQ Intelligence (`precision`, `recall`, `f1_score`, `auc`, `confusion_matrix`)
3. **Experiment F**: Rule-Based Mastery vs Logistic/BKT Estimator (`accuracy`, `f1_score`, `auc`, `confusion_matrix`)
4. **Experiment G**: Mean Baseline vs Ridge & RandomForest Study Duration Estimation (`mae_hours`)
