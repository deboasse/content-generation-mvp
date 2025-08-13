/**
 * Content Type Templates for Unique Article Generation
 * 
 * Each template creates genuinely different content structures and tones
 * to avoid Google's duplicate content penalties.
 */

module.exports = {
  contentTypes: [
    {
      type: "ultimate_guide",
      title_format: "The Complete Guide to {topic} in {location}",
      tone: "authoritative and comprehensive",
      structure: [
        "Introduction with problem statement",
        "What You Need to Know (Basics)",
        "Step-by-Step Process",
        "Common Mistakes to Avoid", 
        "Cost Breakdown and Budgeting",
        "Choosing the Right Professional",
        "Timeline and What to Expect",
        "Conclusion with next steps"
      ],
      target_length: 2500,
      cta: "consultation booking"
    },
    
    {
      type: "case_study",
      title_format: "How We Transformed This {location} Property with {topic}",
      tone: "storytelling and results-focused",
      structure: [
        "The Challenge (Before)",
        "Client Goals and Requirements", 
        "Our Solution and Design Process",
        "Installation Challenges We Overcame",
        "The Results (After)",
        "Client Testimonial",
        "Lessons Learned",
        "Similar Projects We've Completed"
      ],
      target_length: 1800,
      cta: "portfolio viewing"
    },

    {
      type: "cost_breakdown",
      title_format: "{topic} Cost Guide: What to Expect in {location} (2024)",
      tone: "transparent and data-driven",
      structure: [
        "Average Cost Overview",
        "Factors That Affect Pricing",
        "Material Costs vs Labor Costs",
        "Budget vs Premium Options",
        "Hidden Costs to Consider",
        "Financing and Payment Options",
        "How to Get Accurate Quotes",
        "ROI and Property Value Impact"
      ],
      target_length: 2000,
      cta: "free estimate"
    },

    {
      type: "diy_vs_pro",
      title_format: "DIY {topic} vs Hiring Professionals: The Honest Truth",
      tone: "balanced and educational",
      structure: [
        "The Appeal of DIY",
        "What DIY Can Handle",
        "Where DIY Goes Wrong",
        "Professional Advantages",
        "Cost Comparison: Real Numbers",
        "Time Investment Analysis",
        "Risk Assessment",
        "Making the Right Choice"
      ],
      target_length: 1600,
      cta: "professional consultation"
    },

    {
      type: "seasonal_timing",
      title_format: "Best Time for {topic} in {location}: A Seasonal Guide",
      tone: "practical and timing-focused",
      structure: [
        "Why Timing Matters",
        "Spring Installation Benefits",
        "Summer Project Considerations", 
        "Fall Preparation Advantages",
        "Winter Planning Phase",
        "Weather Impact on Installation",
        "Contractor Availability by Season",
        "Planning Your Project Timeline"
      ],
      target_length: 1400,
      cta: "schedule consultation"
    },

    {
      type: "maintenance_guide",
      title_format: "How to Maintain Your {topic}: Expert Tips for {location} Homeowners",
      tone: "helpful and maintenance-focused",
      structure: [
        "Why Maintenance Matters",
        "Daily Care Tips",
        "Seasonal Maintenance Checklist",
        "Common Problems and Solutions",
        "When to Call Professionals",
        "Extending Lifespan Tips",
        "Warning Signs to Watch For",
        "Maintenance Cost Expectations"
      ],
      target_length: 1700,
      cta: "maintenance services"
    },

    {
      type: "design_inspiration",
      title_format: "{topic} Design Ideas That Work in {location}",
      tone: "creative and inspirational",
      structure: [
        "Current Design Trends",
        "Classic Styles That Last",
        "Matching Your Home's Architecture",
        "Material and Color Combinations",
        "Functional Design Elements",
        "Landscaping Integration",
        "Lighting and Accessories",
        "Bringing Your Vision to Life"
      ],
      target_length: 1900,
      cta: "design consultation"
    },

    {
      type: "problem_solution",
      title_format: "Common {topic} Problems in {location} and How to Fix Them",
      tone: "problem-solving and technical",
      structure: [
        "Most Frequent Issues We See",
        "Problem #1: Causes and Solutions",
        "Problem #2: Causes and Solutions",
        "Problem #3: Causes and Solutions",
        "Prevention Strategies",
        "Emergency Fixes vs Long-term Solutions",
        "When to Replace vs Repair",
        "Choosing the Right Contractor"
      ],
      target_length: 1800,
      cta: "problem assessment"
    },

    {
      type: "material_comparison",
      title_format: "Choosing Materials for {topic}: A {location} Homeowner's Guide",
      tone: "technical and comparison-focused",
      structure: [
        "Material Options Overview",
        "Durability Comparison",
        "Climate Considerations for {location}",
        "Aesthetic Differences",
        "Maintenance Requirements by Material",
        "Cost Analysis",
        "Environmental Impact",
        "Making the Final Decision"
      ],
      target_length: 2200,
      cta: "material consultation"
    },

    {
      type: "local_regulations",
      title_format: "{topic} Permits and Regulations in {location}: What You Need to Know",
      tone: "regulatory and informative",
      structure: [
        "Do You Need a Permit?",
        "Local Building Codes",
        "HOA Requirements",
        "Application Process",
        "Typical Approval Timeline",
        "Common Rejection Reasons",
        "Working with Local Officials",
        "Penalties for Non-Compliance"
      ],
      target_length: 1500,
      cta: "permit assistance"
    }
  ],

  // Helper function to select content type based on keywords and existing content
  selectContentType: function(keywords, existingTypes = []) {
    // Avoid recently used types
    const availableTypes = this.contentTypes.filter(type => 
      !existingTypes.includes(type.type)
    );
    
    if (availableTypes.length === 0) {
      // If all types used, reset but avoid the most recent
      return this.contentTypes.filter(type => 
        type.type !== existingTypes[existingTypes.length - 1]
      )[0];
    }
    
    // Select based on keyword characteristics
    const keywordText = keywords.join(' ').toLowerCase();
    
    if (keywordText.includes('cost') || keywordText.includes('price')) {
      return availableTypes.find(t => t.type === 'cost_breakdown') || availableTypes[0];
    }
    
    if (keywordText.includes('diy') || keywordText.includes('yourself')) {
      return availableTypes.find(t => t.type === 'diy_vs_pro') || availableTypes[0];
    }
    
    if (keywordText.includes('maintenance') || keywordText.includes('care')) {
      return availableTypes.find(t => t.type === 'maintenance_guide') || availableTypes[0];
    }
    
    if (keywordText.includes('design') || keywordText.includes('ideas')) {
      return availableTypes.find(t => t.type === 'design_inspiration') || availableTypes[0];
    }
    
    if (keywordText.includes('problem') || keywordText.includes('repair')) {
      return availableTypes.find(t => t.type === 'problem_solution') || availableTypes[0];
    }
    
    // Default to random selection from available types
    return availableTypes[Math.floor(Math.random() * availableTypes.length)];
  }
};