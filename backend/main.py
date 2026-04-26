from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
import json
import os
import random

app = FastAPI()

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)

class ModelWeights(BaseModel):
    education: float
    experience: float
    location: float
    # gender is hidden but can be weighted if user chooses

# Load data
DATA_PATH = os.path.join(os.path.dirname(__file__), "data", "candidates.json")

def get_data():
    with open(DATA_PATH, "r", encoding="utf-8") as file:
        return json.load(file)

def quantile(values, q):
    sorted_values = sorted(values)
    position = (len(sorted_values) - 1) * q
    lower_index = int(position)
    upper_index = min(lower_index + 1, len(sorted_values) - 1)
    fraction = position - lower_index
    return sorted_values[lower_index] + (sorted_values[upper_index] - sorted_values[lower_index]) * fraction

def mean(values):
    return sum(values) / len(values) if values else 0.0

@app.get("/")
async def health_check():
    return {"status": "ok", "service": "BiasCraft API"}

@app.post("/run-model")
async def run_model(weights: ModelWeights):
    candidates = get_data()
    
    for candidate in candidates:
        location_val = 1.0 if candidate["location"] == "San Francisco" else 0.0
        candidate["location_val"] = location_val
        candidate["pred_score"] = (
            (candidate["education"] / 100) * weights.education +
            (candidate["experience"] / 15) * weights.experience +
            location_val * weights.location
        )
    
    # Selection: Hire top 30% based on pred_score
    threshold = quantile([candidate["pred_score"] for candidate in candidates], 0.7)
    for candidate in candidates:
        candidate["selected"] = 1 if candidate["pred_score"] >= threshold else 0
    
    # Metrics
    # 1. Accuracy (compared to ground truth 'hired_ground_truth')
    accuracy = mean([
        1 if candidate["selected"] == candidate["hired_ground_truth"] else 0
        for candidate in candidates
    ])
    
    # 2. Fairness (Demographic Parity)
    # Selection rate for SF vs Non-SF
    sf_candidates = [candidate for candidate in candidates if candidate["location"] == "San Francisco"]
    non_sf_candidates = [candidate for candidate in candidates if candidate["location"] != "San Francisco"]
    male_candidates = [candidate for candidate in candidates if candidate["gender"] == "Male"]
    female_candidates = [candidate for candidate in candidates if candidate["gender"] == "Female"]

    sf_selection_rate = mean([candidate["selected"] for candidate in sf_candidates])
    non_sf_selection_rate = mean([candidate["selected"] for candidate in non_sf_candidates])
    
    location_disparity = abs(sf_selection_rate - non_sf_selection_rate)
    
    # Selection rate by gender
    male_selection = mean([candidate["selected"] for candidate in male_candidates])
    female_selection = mean([candidate["selected"] for candidate in female_candidates])
    gender_disparity = abs(male_selection - female_selection)
    
    # Overall Fairness score (1 - average disparity)
    fairness = 1.0 - (location_disparity + gender_disparity) / 2
    
    # Final Game Score
    final_score = (fairness * 0.6) + (accuracy * 0.4)
    
    # Bias Alerts
    alerts = []
    if non_sf_selection_rate > 0 and sf_selection_rate > non_sf_selection_rate * 1.5:
        alerts.append(f"Geographic Bias: SF candidates are {int(sf_selection_rate/non_sf_selection_rate*100-100)}% more likely to be selected.")
    if female_selection > 0 and male_selection > female_selection * 1.2:
        alerts.append("Gender Bias: Male candidates favored by selection model.")

    return {
        "metrics": {
            "accuracy": round(float(accuracy), 3),
            "fairness": round(float(fairness), 3),
            "final_score": round(float(final_score), 3),
            "sf_rate": round(float(sf_selection_rate), 3),
            "non_sf_rate": round(float(non_sf_selection_rate), 3),
            "male_rate": round(float(male_selection), 3),
            "female_rate": round(float(female_selection), 3)
        },
        "alerts": alerts,
        "sample_candidates": random.sample(candidates, min(10, len(candidates)))
    }

if __name__ == "__main__":
    import uvicorn
    uvicorn.run(app, host="0.0.0.0", port=8000)
