import classNames from 'classnames';
import React, { PureComponent } from 'react';
import { Link, withRouter } from 'react-router-dom';
import i18n from 'app/lib/i18n';
import styles from './index.styl';

class NavTabs extends PureComponent {
    static propTypes = {
      ...withRouter.propTypes
    };

    renderTab({ path, icon, label }) {
      const active = this.props.location.pathname.indexOf(path) === 0;

      return (
        <Link
          aria-current={active ? 'page' : undefined}
          aria-label={label}
          className={classNames(styles.navTab, { [styles.active]: active })}
          title={label}
          to={path}
        >
          <i aria-hidden="true" className={classNames('fa', 'fa-fw', icon)} />
          <span className={styles.navTabLabel}>{label}</span>
        </Link>
      );
    }

    render() {
      return (
        <nav aria-label="Main navigation" className={styles.navTabs}>
          {this.renderTab({ path: '/workspace', icon: 'fa-cube', label: i18n._('Workspace') })}
          {this.renderTab({ path: '/settings', icon: 'fa-cog', label: i18n._('Settings') })}
        </nav>
      );
    }
}

export default withRouter(NavTabs);
