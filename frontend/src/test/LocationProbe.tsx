import { useLocation } from 'react-router'

// Shows the current path + query, so tests can check where a click navigated.
function LocationProbe() {
  const { pathname, search } = useLocation()
  return <output data-testid="location">{pathname + search}</output>
}

export default LocationProbe
