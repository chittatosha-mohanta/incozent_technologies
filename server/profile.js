const {groups,repeat} = require('../js/profile-schema');
const sections = Object.assign({},...Object.values(groups));
const LIMIT = 25;
function validProfile(profile) {
  if (!profile || typeof profile !== 'object' || Array.isArray(profile)) return false;
  return Object.entries(profile).every(([path,value]) => {
    if (path.endsWith(' count') && repeat.includes(path.slice(0,-6))) return Number.isInteger(value) && value >= 1 && value <= LIMIT;
    const [section,index,...parts] = path.split('/');
    const field = parts.join('/');
    if (!Object.hasOwn(sections,section) || !/^(0|[1-9]\d?)$/.test(index) ||
        Number(index) >= (repeat.includes(section) ? LIMIT : 1)) return false;
    if (sections[section].includes('?'+field)) return typeof value === 'boolean';
    if (!sections[section].includes(field) || field === 'Email') return false;
    if (field === 'Resume' || field === 'Avatar') return value && typeof value.name === 'string' &&
      value.name.length <= 255 && Object.keys(value).length === 1;
    return typeof value === 'string' && value.length <= 5000;
  });
}
module.exports = {validProfile};
