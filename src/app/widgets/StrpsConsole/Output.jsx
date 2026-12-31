import cx from 'classnames';
import PropTypes from 'prop-types';
import React, { PureComponent } from 'react';
import { filterEntries } from './ConsoleLog';
import Row from './Row';
import { FILTER_ERRORS, LAYOUT_FEED } from './constants';
import styles from './index.styl';

class Output extends PureComponent {
    static propTypes = {
      entries: PropTypes.array,
      layout: PropTypes.string,
      filter: PropTypes.string,
      minimized: PropTypes.bool,
      isFullscreen: PropTypes.bool
    };

    node = null;

    // Follow the new entries until the user scrolls up
    isAtBottom = true;

    handleScroll = () => {
      const { scrollTop, scrollHeight, clientHeight } = this.node;
      if (clientHeight > 0) {
        this.isAtBottom = scrollHeight - scrollTop - clientHeight < 10;
      }
    };

    componentDidMount() {
      this.scrollToBottom();
    }

    componentDidUpdate(prevProps) {
      if (this.isAtBottom || prevProps.filter !== this.props.filter || prevProps.layout !== this.props.layout) {
        this.scrollToBottom();
      }
    }

    scrollToBottom() {
      this.isAtBottom = true;
      this.node.scrollTop = this.node.scrollHeight;
    }

    render() {
      const { entries, layout, filter } = this.props;
      const rows = layout === LAYOUT_FEED
        ? entries.filter(entry => !entry.matched) // The row of a command shows its reply
        : filterEntries(entries, filter);

      return (
        <div
          ref={node => {
            this.node = node;
          }}
          role="log"
          aria-label="Console output"
          aria-live="off"
          tabIndex={0} // eslint-disable-line jsx-a11y/no-noninteractive-tabindex
          className={cx(styles.output, { [styles.feed]: layout === LAYOUT_FEED })}
          onScroll={this.handleScroll}
        >
          {rows.map(entry => (
            <Row key={entry.id} entry={entry} layout={layout} showCommand={filter === FILTER_ERRORS} />
          ))}
        </div>
      );
    }
}

export default Output;
