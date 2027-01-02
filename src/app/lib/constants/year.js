// The wrapped always covers the last finished year. UTC keeps server and browser in agreement.
const getWrappedYear = (date = new Date()) => date.getUTCFullYear() - 1;

const yearNumber = getWrappedYear();
const yearString = String(yearNumber);

export { getWrappedYear, yearNumber, yearString };
