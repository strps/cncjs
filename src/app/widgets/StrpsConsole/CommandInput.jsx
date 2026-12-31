import PropTypes from 'prop-types';
import React, { PureComponent } from 'react';
import i18n from 'app/lib/i18n';
import Icon from 'app/widgets/StrpsAxes/components/Icon';
import History from '../Console/History';
import styles from './index.styl';

class CommandInput extends PureComponent {
    static propTypes = {
      onSend: PropTypes.func.isRequired
    };

    state = {
      value: ''
    };

    history = new History(1000);

    // True while the field shows a command from the history
    isBrowsing = false;

    handleChange = (event) => {
      this.isBrowsing = false;
      this.setState({ value: event.target.value });
    };

    handleKeyDown = (event) => {
      if (event.key === 'ArrowUp') {
        event.preventDefault();
        this.showPrevious();
      } else if (event.key === 'ArrowDown') {
        event.preventDefault();
        this.showNext();
      }
    };

    handleSubmit = (event) => {
      event.preventDefault();
      const command = this.state.value.trim();
      if (!command) {
        return;
      }
      this.history.resetIndex();
      this.history.push(command);
      this.isBrowsing = false;
      this.props.onSend(command);
      this.setState({ value: '' });
    };

    showPrevious = () => {
      if (!this.isBrowsing) {
        this.history.resetIndex();
      }
      const command = this.isBrowsing ? this.history.back() : this.history.current();
      if (command !== undefined) {
        this.isBrowsing = true;
        this.setState({ value: command });
      }
    };

    showNext = () => {
      if (!this.isBrowsing) {
        return;
      }
      const command = this.history.forward();
      this.isBrowsing = command !== undefined;
      this.setState({ value: command === undefined ? '' : command });
    };

    render() {
      const { value } = this.state;

      return (
        <form className={styles.commandInput} onSubmit={this.handleSubmit}>
          <div className={styles.field}>
            <span aria-hidden="true" className={styles.prompt}>{'>'}</span>
            <input
              type="text"
              value={value}
              onChange={this.handleChange}
              onKeyDown={this.handleKeyDown}
              placeholder={i18n._('Enter a command')}
              aria-label={i18n._('Command')}
              autoComplete="off"
              autoCorrect="off"
              autoCapitalize="off"
              spellCheck={false}
              enterkeyhint="send"
            />
            <div className={styles.history}>
              <button
                type="button"
                aria-label="Previous command"
                title={i18n._('Previous command')}
                onClick={this.showPrevious}
              >
                <i aria-hidden="true" className="fa fa-caret-up" />
              </button>
              <button
                type="button"
                aria-label="Next command"
                title={i18n._('Next command')}
                onClick={this.showNext}
              >
                <i aria-hidden="true" className="fa fa-caret-down" />
              </button>
            </div>
          </div>
          <button type="submit" className={styles.send}>
            <Icon name="send" />
            {i18n._('Send')}
          </button>
        </form>
      );
    }
}

export default CommandInput;
