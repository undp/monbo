## ADDED Requirements

### Requirement: The Spanish documentation calls the unit a "parcela"

The Spanish sections of the in-app documentation SHALL call the unit of analysis "parcela" (plural "parcelas"), never "finca", as the Spanish interface does, and SHALL quote interface texts as the interface now prints them. The English sections SHALL keep "farm". A test SHALL fail when a Spanish section says "finca" or "fincas".

#### Scenario: The upload section

- **WHEN** the page is in Spanish and the user opens the documentation's upload section
- **THEN** it speaks of "parcelas", and no section says "finca"

#### Scenario: The English documentation

- **WHEN** the page is in English
- **THEN** the documentation still says "farm"
