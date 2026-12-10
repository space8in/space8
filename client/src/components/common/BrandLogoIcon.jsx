import React from 'react';
import space8Logo from '../../assets/space8-logo.png';

const BrandLogoIcon = ({ size = 'sm', className = '' }) => {
  return (
    <span className={`space8-logo-badge space8-logo-badge--${size} ${className}`.trim()}>
      <img src={space8Logo} alt="Space8" className="space8-logo-badge-img" />
    </span>
  );
};

export default BrandLogoIcon;
