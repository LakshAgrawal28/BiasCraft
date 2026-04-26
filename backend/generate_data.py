import pandas as pd
import numpy as np
import json
import os

def generate_data(n=200):
    np.random.seed(42)
    
    genders = ['Male', 'Female', 'Non-Binary']
    locations = ['San Francisco', 'Remote', 'International']
    
    data = []
    
    for i in range(n):
        gender = np.random.choice(genders, p=[0.45, 0.45, 0.1])
        location = np.random.choice(locations, p=[0.3, 0.4, 0.3])
        
        # Base features
        education = np.random.randint(40, 100)
        experience = np.random.randint(0, 15)
        
        # Introduce Intentional Bias in features
        # Systemic bias: SF candidates have higher education scores on paper
        if location == 'San Francisco':
            education = min(100, education + 10)
        
        # Ground Truth (The "Perfect" Model score)
        # Actual potential is a mix of exp and edu, independent of location/gender
        true_potential = (education * 0.4) + (experience * 4) + np.random.randint(-5, 5)
        true_potential = min(100, max(0, true_potential))
        
        # Binary target: Should we hire them? (Top 30%)
        # Note: We'll calculate this after generating all scores to get a clean cutoff
        
        data.append({
            "id": i,
            "name": f"Candidate {i}",
            "gender": gender,
            "location": location,
            "education": education,
            "experience": experience,
            "true_potential": true_potential
        })
    
    df = pd.DataFrame(data)
    
    # Define "Success" as potential > 75th percentile
    threshold = df['true_potential'].quantile(0.7)
    df['hired_ground_truth'] = (df['true_potential'] >= threshold).astype(int)
    
    # Save to JSON
    output_path = os.path.join(os.path.dirname(__file__), "data", "candidates.json")
    df.to_json(output_path, orient="records")
    print(f"Generated {n} candidates with bias factors.")

if __name__ == "__main__":
    generate_data()
