const STYLES = {
  Pending: 'bg-yellow-100 text-yellow-800',  
  Delivering: 'bg-blue-100 text-blue-800',
  Delivered: 'bg-green-100 text-green-800',
  Cancelled: 'bg-gray-200 text-gray-700',
};

const StatusBadge = ({ status }) => (
  <span className={`inline-block px-2 py-0.5 rounded text-sm font-medium ${STYLES[status] || STYLES.Cancelled}`}>
    {status}
  </span>
);

export default StatusBadge;