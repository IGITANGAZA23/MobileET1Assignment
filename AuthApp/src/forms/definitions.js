// The 8 form exercises from the slides. Each field has its own validation rule.
import {
  email, filled, futureDate, isInteger, isNumber, minLength, optionalEmail,
  parseDate, phone, positiveNumber, required, startOfToday,
} from './validators';

const text = (name, label, validate, extra) => ({ name, label, type: 'text', validate, ...extra });
const mustChoose = (name, label, options) => ({ name, label, type: 'choice', options, validate: required(`${label} is required.`) });
const needed = (name, label, extra) => text(name, label, required(`${label} is required.`), extra);
const emailField = (validate = email, label = 'Email') => text('email', label, validate, { keyboard: 'email-address' });
const phoneField = (label = 'Phone number') => text('phone', label, phone, { keyboard: 'phone-pad', placeholder: '0788123456' });
const maxChars = (name, label, max) => ({
  name, label: `${label} (optional, max ${max} characters)`, type: 'multiline',
  validate: (v) => ((v || '').length > max ? `${label} must be at most ${max} characters.` : ''),
});

const DOCTORS = {
  'General medicine': ['Dr. Uwase', 'Dr. Mugisha'],
  Pediatrics: ['Dr. Ingabire', 'Dr. Habimana'],
  Dentistry: ['Dr. Keza', 'Dr. Nshuti'],
};

export const FORMS = [
  {
    id: 'registration', number: 1, title: 'User Registration', submit: 'Create account',
    fields: [
      text('fullName', 'Full name', minLength(3, 'Full name is required.', 'Full name must contain at least 3 characters.')),
      emailField(),
      { name: 'password', label: 'Password', type: 'password',
        validate: (v) => ((v || '').length >= 8 ? '' : 'Password must contain at least 8 characters.') },
      { name: 'confirm', label: 'Confirm password', type: 'password',
        validate: (v, all) => (!v ? 'Please confirm your password.' : v === all.password ? '' : 'Passwords do not match.') },
      phoneField(),
      { name: 'terms', label: 'I accept the terms and conditions', type: 'switch',
        validate: (v) => (v ? '' : 'You must accept the terms and conditions.') },
    ],
    success: (v) => `Account created successfully. Welcome, ${v.fullName.trim()}!`,
  },
  {
    id: 'admission', number: 2, title: 'Student Admission', submit: 'Apply for admission',
    fields: [
      needed('studentName', 'Student name'),
      text('birthDate', 'Date of birth (YYYY-MM-DD)', (v) => {
        if (!filled(v)) return 'Date of birth is required.';
        const date = parseDate(v);
        if (!date) return 'Date of birth must be a real date (YYYY-MM-DD).';
        return date >= startOfToday() ? 'Date of birth must be in the past.' : '';
      }, { placeholder: '2005-03-21' }),
      mustChoose('gender', 'Gender', ['Female', 'Male']),
      needed('nationality', 'Nationality'),
      emailField(),
      phoneField(),
      needed('previousSchool', 'Previous school'),
      mustChoose('program', 'Program', ['Software Development', 'Networking', 'Multimedia', 'Accounting']),
      text('score', 'Academic score (0 to 100)', (v) => {
        if (!filled(v)) return 'Academic score is required.';
        if (!isNumber(v) || Number(v) < 0 || Number(v) > 100) return 'Academic score must be a number between 0 and 100.';
        return Number(v) < 50 ? 'Academic score must be at least 50 for the application to proceed.' : '';
      }, { keyboard: 'numeric' }),
    ],
    success: (v) => `Application received.\n${v.studentName.trim()}, ${v.program}, score ${v.score}.`,
  },
  {
    id: 'transfer', number: 3, title: 'Banking Transfer', submit: 'Continue',
    disableWhenInvalid: true, confirmScreen: true,
    fields: [
      needed('accountName', 'Account name'),
      text('accountNumber', 'Account number', (v) =>
        !filled(v) ? 'Account number is required.' : /^\d+$/.test(v) ? '' : 'Account number must contain numbers only.', { keyboard: 'number-pad' }),
      text('amount', 'Amount', positiveNumber('Amount'), { keyboard: 'numeric' }),
      mustChoose('currency', 'Currency', ['RWF', 'USD', 'EUR']),
      maxChars('description', 'Transfer description', 100),
      { name: 'pin', label: 'PIN (4 digits)', type: 'password', secret: true, maxLength: 4, keyboard: 'number-pad',
        validate: (v) => (/^\d{4}$/.test(v || '') ? '' : 'PIN must be exactly 4 digits.') },
    ],
    success: (v) => `Transfer of ${v.amount} ${v.currency} to ${v.accountName.trim()} completed (simulation).`,
  },
  {
    id: 'appointment', number: 4, title: 'Hospital Appointment', submit: 'Request appointment',
    fields: [
      needed('patientName', 'Patient name'),
      phoneField(),
      emailField(optionalEmail, 'Email (optional)'),
      mustChoose('department', 'Department', Object.keys(DOCTORS)),
      { ...mustChoose('doctor', 'Doctor', (all) => DOCTORS[all.department] || []), emptyHint: 'Choose a department first.' },
      text('date', 'Appointment date (YYYY-MM-DD)', futureDate('Appointment date'), { placeholder: '2027-01-15' }),
      text('time', 'Appointment time (HH:MM)', (v) =>
        !filled(v) ? 'Appointment time is required.' : /^([01]\d|2[0-3]):[0-5]\d$/.test(v) ? '' : 'Use 24-hour time, for example 14:30.', { placeholder: '09:30' }),
      { name: 'reason', label: 'Reason for visit', type: 'multiline',
        validate: minLength(10, 'Reason for visit is required.', 'Reason must contain at least 10 characters.') },
    ],
    success: (v) => `Appointment requested with ${v.doctor} (${v.department}) on ${v.date} at ${v.time}.`,
  },
  {
    id: 'job', number: 5, title: 'Job Application', submit: 'Submit application',
    fields: [
      needed('fullName', 'Full name'),
      emailField(),
      phoneField(),
      mustChoose('position', 'Position', ['Mobile developer', 'UI designer', 'QA tester']),
      mustChoose('education', 'Education level', ['Diploma', 'Bachelor', 'Master']),
      text('experience', 'Years of experience', (v) =>
        !filled(v) ? 'Years of experience is required.' : !isNumber(v) || Number(v) < 0 ? 'Years of experience must be 0 or more.' : '', { keyboard: 'numeric' }),
      { name: 'coverLetter', label: 'Cover letter (at least 50 characters)', type: 'multiline', counter: true,
        validate: minLength(50, 'Cover letter is required.', 'Cover letter must contain at least 50 characters.') },
      { name: 'cv', label: 'CV (PDF or Word)', type: 'file',
        validate: (v) => (!v ? 'Please select your CV.' : /\.(pdf|docx?)$/i.test(v) ? '' : 'CV must be a PDF or Word file.') },
    ],
    success: () => 'Application submitted successfully',
  },
  {
    id: 'checkout', number: 6, title: 'E-Commerce Checkout', submit: 'Place order',
    fields: [
      needed('customerName', 'Customer name'),
      phoneField(),
      emailField(),
      needed('address', 'Delivery address'),
      needed('city', 'City'),
      text('quantity', 'Product quantity', (v) =>
        !filled(v) ? 'Product quantity is required.' : !isInteger(v) ? 'Quantity must be a whole number.' : Number(v) <= 0 ? 'Quantity must be greater than 0' : '', { keyboard: 'numeric' }),
      mustChoose('payment', 'Payment method', ['Mobile Money', 'Card', 'Cash on delivery']),
      mustChoose('delivery', 'Delivery option', ['Standard', 'Express', 'Pick up']),
    ],
    success: (v) => `Order summary\nCustomer: ${v.customerName.trim()}\nDeliver to: ${v.address.trim()}, ${v.city.trim()}\nQuantity: ${v.quantity}\nPayment: ${v.payment}\nDelivery: ${v.delivery}`,
  },
  {
    id: 'event', number: 7, title: 'Event Registration', submit: 'Register',
    fields: [
      needed('fullName', 'Full name'),
      emailField(),
      phoneField(),
      needed('organization', 'Organization'),
      needed('jobTitle', 'Job title'),
      mustChoose('attendance', 'Attendance type', ['Physical', 'Virtual', 'Hybrid']),
      text('days', 'Number of days (1 to 3)', (v) =>
        !filled(v) ? 'Number of days is required.' : !isInteger(v) || Number(v) < 1 || Number(v) > 3 ? 'Number of days must be between 1 and 3.' : '', { keyboard: 'number-pad' }),
      text('dietary', 'Dietary requirement (optional)', () => ''),
    ],
    success: (v) => `Registration Successful\n\nName: ${v.fullName.trim()}\nOrganization: ${v.organization.trim()}\nAttendance: ${v.attendance}\nDays: ${v.days}`,
  },
  {
    id: 'rental', number: 8, title: 'Property Rental', submit: 'Apply to rent',
    fields: [
      needed('applicantName', 'Applicant name'),
      phoneField(),
      emailField(),
      mustChoose('propertyType', 'Property type', ['Apartment', 'House', 'Studio']),
      text('bedrooms', 'Number of bedrooms', (v) =>
        !filled(v) ? 'Number of bedrooms is required.' : !isInteger(v) || Number(v) <= 0 ? 'Bedrooms must be a whole number greater than 0.' : '', { keyboard: 'number-pad' }),
      // Not in the slide's field list, but needed to apply the "3 times the rent" rule.
      text('rent', 'Monthly rent of the property (RWF)', positiveNumber('Monthly rent'), { keyboard: 'numeric' }),
      text('income', 'Monthly income (RWF)', (v, all) => {
        const basic = positiveNumber('Monthly income')(v);
        if (basic) return basic;
        return Number(all.rent) > 0 && Number(v) < 3 * Number(all.rent) ? 'Monthly income must be at least 3 times the monthly rent.' : '';
      }, { keyboard: 'numeric' }),
      needed('location', 'Preferred location'),
      text('moveIn', 'Move-in date (YYYY-MM-DD)', futureDate('Move-in date'), { placeholder: '2027-02-01' }),
      mustChoose('employment', 'Employment status', ['Employed', 'Self-employed', 'Student', 'Unemployed']),
      maxChars('notes', 'Additional information', 250),
    ],
    success: (v) => `Rental application received for a ${v.propertyType.toLowerCase()} in ${v.location.trim()}, moving in ${v.moveIn}.`,
  },
];

export const initialValues = (form) =>
  Object.fromEntries(form.fields.map((f) => [f.name, f.type === 'switch' ? false : '']));

export const validateForm = (form, values) =>
  Object.fromEntries(form.fields.map((f) => [f.name, f.validate(values[f.name], values)]).filter(([, error]) => error));
