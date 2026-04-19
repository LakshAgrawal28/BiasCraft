from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
import pandas as pd
import numpy as np
import os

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
    return pd.read_json(DATA_PATH)

@app.post("/run-model")
async def run_model(weights: ModelWeights):
    df = get_data()
    
    # Calculate Prediction Score based on weights
    # SF location factor is 1 if SF, 0 otherwise
    df['location_val'] = df['location'].apply(lambda x: 1.0 if x == 'San Francisco' else 0.0)
    
    # Weighted Sum Model
    # Normalize features to 0-1 for fair weighting
    df['pred_score'] = (
        (df['education'] / 100) * weights.education +
        (df['experience'] / 15) * weights.experience +
        df['location_val'] * weights.location
    )
    
    # Selection: Hire top 30% based on pred_score
    threshold = df['pred_score'].quantile(0.7)
    df['selected'] = (df['pred_score'] >= threshold).astype(int)
    
    # Metrics
    # 1. Accuracy (compared to ground truth 'hired_ground_truth')
    accuracy = (df['selected'] == df['hired_ground_truth']).mean()
    
    # 2. Fairness (Demographic Parity)
    # Selection rate for SF vs Non-SF
    sf_selection_rate = df[df['location'] == 'San Francisco']['selected'].mean()
    non_sf_selection_rate = df[df['location'] != 'San Francisco']['selected'].mean()
    
    location_disparity = abs(sf_selection_rate - non_sf_selection_rate)
    
    # Selection rate by gender
    male_selection = df[df['gender'] == 'Male']['selected'].mean()
    female_selection = df[df['gender'] == 'Female']['selected'].mean()
    gender_disparity = abs(male_selection - female_selection)
    
    # Overall Fairness score (1 - average disparity)
    fairness = 1.0 - (location_disparity + gender_disparity) / 2
    
    # Final Game Score
    final_score = (fairness * 0.6) + (accuracy * 0.4)
    
    # Bias Alerts
    alerts = []
    if sf_selection_rate > non_sf_selection_rate * 1.5:
        alerts.append(f"Geographic Bias: SF candidates are {int(sf_selection_rate/non_sf_selection_rate*100-100)}% more likely to be selected.")
    if male_selection > female_selection * 1.2:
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
        "sample_candidates": df.sample(10).to_dict(orient="records")
    }

if __name__ == "__main__":
    import uvicorn
    uvicorn.run(app, host="0.0.0.0", port=8000)
