export default {

	//helper function for use with persistance factors
	addFractionalYears (date, years) {
		const result = new Date(date);
		const wholeYears = Math.floor(years);
		const fractionalYear = years - wholeYears;
		// Add whole years
		result.setFullYear(result.getFullYear() + wholeYears);
		// Add fractional part as approximate days
		const daysToAdd = fractionalYear * 365.25;
		result.setDate(result.getDate() + daysToAdd);
		return result;
	},

	getYearFractionRemaining(date) {
		const year = date.getFullYear();

		// Get start and end of year
		const yearStart = new Date(year, 0, 1);
		const yearEnd = new Date(year + 1, 0, 1);

		// Calculate total milliseconds in year
		const totalMs = yearEnd - yearStart;

		// Calculate remaining milliseconds
		const remainingMs = yearEnd - date;

		// Return fraction remaining
		return remainingMs / totalMs;
	},
	getYearFractionPassed(date) {
		const year = date.getFullYear();

		// Get start and end of year
		const yearStart = new Date(year, 0, 1);
		const yearEnd = new Date(year + 1, 0, 1);

		// Calculate total milliseconds in year
		const totalMs = yearEnd - yearStart;

		// Calculate remaining milliseconds
		const passedMs = date - yearStart;

		// Return fraction remaining
		return passedMs / totalMs;
	},

	emFactorLinearRegression(emissionFactors, year) {
		const years = emissionFactors.map(factor => factor.year);
		const emissionFactorValues = emissionFactors.map(factor => factor.co2eemissionfactor);

		// Calculate the averages of years and emission factors
		const avgYear = _.mean(years);
		const avgEmissionFactor = _.mean(emissionFactorValues);

		// Calculate the slope (m) for the regression line
		// using m = Sxy/Sxx
		// Sxy =  sum over i { (xi - average(x))(yi - average(y)) }
		// Sxx = sum over i { (xi - average(x))^2 }
		const numerator = _.sum(years.map((year, i) => (year - avgYear) * (emissionFactorValues[i] - avgEmissionFactor)));
		const denominator = _.sum(years.map(year => Math.pow(year - avgYear, 2)));
		const slope = numerator / denominator;

		// Calculate the intercept (c) for the regression line
		const intercept = avgEmissionFactor - slope * avgYear;

		// Project the emission factor using the regression line equation
		let emissionFactor = slope * year + intercept;

		// Ensure emission factors are not negative
		if (emissionFactor < 0) {
			emissionFactor = 0;
		}
		return emissionFactor;
	}
}