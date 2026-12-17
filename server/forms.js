const schemas = {
  'Contact Inquiries': 'company email subject message',
  'Dataset Requests': 'company business_email job_title country dataset_types other_dataset_type num_participants num_samples duration geography demographics environment device camera resolution frame_rate metadata_requirements annotation_requirements quality_requirements review_requirements acceptance_criteria start_date delivery_date urgency project_description technical_specifications sop_availability additional_requirements',
  'Participant Applications': 'email country city age_range languages device_type availability preferred_categories',
  'Pilot Requests': 'company email dataset_type timeline project_description',
  'Data Rights Requests': 'email phone relationship request_type details'
};
function validForm(data) {
  if (!data || typeof data.form_type !== 'string' || !Object.hasOwn(schemas, data.form_type)) return false;
  const email = data.business_email || data.email;
  if (typeof email !== 'string' || email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return false;
  if (typeof data.full_name !== 'string' || !data.full_name.trim() || data.full_name.length > 200) return false;
  const required = {
    'Contact Inquiries':['subject','message'],
    'Pilot Requests':['company','dataset_type','project_description'],
    'Dataset Requests':['company','country','project_description'],
    'Participant Applications':['country','city','age_range'],
    'Data Rights Requests':['relationship','request_type','details']
  }[data.form_type];
  if (!required.every(k => typeof data[k] === 'string' && data[k].trim())) return false;
  const rights = data.form_type === 'Data Rights Requests';
  if (rights ? data.consent_verification !== true : data.consent_service !== true || data.consent_notice !== true) return false;
  const fields = new Set(['form_type','full_name','dpdp_banner_consent', ...schemas[data.form_type].split(' '),
    ...(rights ? ['consent_verification'] : ['consent_service','consent_marketing','consent_notice'])]);
  return Object.entries(data).every(([key,value]) => {
    if (!fields.has(key)) return false;
    if (key.startsWith('consent_')) return typeof value === 'boolean';
    if (key === 'dpdp_banner_consent') return value && typeof value === 'object' && !Array.isArray(value) &&
      Object.entries(value).every(([k,v]) => k === 'timestamp' ? typeof v === 'string' && v.length <= 40 :
        ['necessary','analytics','marketing','default'].includes(k) && typeof v === 'boolean');
    if (['preferred_categories','dataset_types'].includes(key)) return Array.isArray(value) && value.length <= 50 &&
      value.every(item => typeof item === 'string' && item.length <= 160);
    return typeof value === 'string' && value.length <= 5000;
  });
}
module.exports = { validForm };
