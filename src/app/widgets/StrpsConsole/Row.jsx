import cx from 'classnames';
import PropTypes from 'prop-types';
import React, { PureComponent } from 'react';
import i18n from 'app/lib/i18n';
import Icon from 'app/widgets/StrpsAxes/components/Icon';
import {
  ENTRY_COMMAND,
  ENTRY_ERROR,
  ENTRY_OK,
  LAYOUT_FEED,
  STATUS_ERROR,
  STATUS_OK,
  STATUS_PENDING
} from './constants';
import styles from './index.styl';

const formatTime = (time) => time.toTimeString().slice(0, 8);

const Status = ({ status }) => {
  if (status === STATUS_PENDING) {
    return <i role="img" aria-label="Pending" className={cx('fa fa-spinner fa-spin', styles.status, styles.pending)} />;
  }
  if (status === STATUS_OK) {
    return <span role="img" aria-label="OK" className={cx(styles.status, styles.ok)}><Icon name="check" /></span>;
  }
  if (status === STATUS_ERROR) {
    return <span role="img" aria-label="Error" className={cx(styles.status, styles.error)}><Icon name="cross" /></span>;
  }
  return <span role="img" aria-label="Unknown" title={i18n._('No reply available')} className={cx(styles.status, styles.unknown)}>–</span>;
};

Status.propTypes = {
  status: PropTypes.string
};

const ErrorText = ({ error }) => (
  <div className={styles.errorText}>
    <strong>{error.code}</strong>
    {error.message && <div>{error.message}</div>}
  </div>
);

ErrorText.propTypes = {
  error: PropTypes.object
};

const Command = ({ text, source }) => (
  <span className={styles.command} title={source}>
    <span className={styles.prompt}>{'> '}</span>
    {text}
  </span>
);

Command.propTypes = {
  text: PropTypes.string,
  source: PropTypes.string
};

const FeedRow = ({ entry: { type, text, source, time, status, error } }) => {
  if (type === ENTRY_COMMAND) {
    return (
      <div className={cx(styles.feedRow, { [styles.failed]: error })}>
        <div className={styles.feedCommand}>
          <Command text={text} source={source} />
          <time>{formatTime(time)}</time>
          <Status status={status} />
        </div>
        {error && <ErrorText error={error} />}
      </div>
    );
  }
  if (type === ENTRY_ERROR) {
    return <div className={cx(styles.feedRow, styles.failed)}><ErrorText error={error} /></div>;
  }
  return <div className={cx(styles.feedRow, styles.info)}>{text}</div>;
};

FeedRow.propTypes = {
  entry: PropTypes.object
};

const TerminalRow = ({ entry: { type, text, source, command, error }, showCommand }) => {
  if (type === ENTRY_COMMAND) {
    return <div><Command text={text} source={source} /></div>;
  }
  if (type === ENTRY_ERROR) {
    return (
      <div>
        {showCommand && command && <Command text={command} />}
        <ErrorText error={error} />
      </div>
    );
  }
  return <div className={type === ENTRY_OK ? styles.okText : styles.info}>{text}</div>;
};

TerminalRow.propTypes = {
  entry: PropTypes.object,
  showCommand: PropTypes.bool
};

// Renders again only when the entry changes, because the output can have many rows
class Row extends PureComponent {
    static propTypes = {
      entry: PropTypes.object,
      layout: PropTypes.string,
      showCommand: PropTypes.bool
    };

    render() {
      const { entry, layout, showCommand } = this.props;

      return layout === LAYOUT_FEED
        ? <FeedRow entry={entry} />
        : <TerminalRow entry={entry} showCommand={showCommand} />;
    }
}

export default Row;
