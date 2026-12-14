import { quickpickle } from 'quickpickle';

export default {
  plugins: [quickpickle()],
  test: { include: ['features/*.feature', 'tests/*.test.js'], setupFiles: ['./tests/steps.js', './tests/screen-steps.js'] },
};
