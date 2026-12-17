// Edit to match your hotel
export const LOCATION = 'Chennai, Tamil Nadu'
export const FREE = 'toothpaste, toothbrush and soap'
export const BEDS = c => c <= 1 ? '1 single bed, 2 pillows' : c <= 2 ? '1 queen bed, 4 pillows' : '2 queen beds, 6 pillows'

// Sample services and prices: replace with what the hotel really offers
export const SERVICES = [
  ['Parking', 'Guest car and bike parking', ['Car parking, free', 'Bike parking, free']],
  ['Tourist cab', 'Cabs with a driver', ['Airport pickup, ₹900', 'Full-day cab, ₹2500']],
  ['Canteen', 'Food served in the hotel', ['South Indian breakfast, ₹120', 'Veg meals, ₹180', 'Chicken biryani, ₹250']],
  ['Sightseeing', 'Guided day packages', ['Marina Beach and Kapaleeshwarar Temple, ₹1200', 'Mahabalipuram day trip, ₹2200']],
  ['Drivers room', 'Shared room where drivers of staying guests can rest overnight', ['Bed for your driver, free']],
  ['Security', 'CCTV in common areas and a 24-hour front desk', []]
]
