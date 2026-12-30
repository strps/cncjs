import omit from 'lodash/omit';
import PropTypes from 'prop-types';
import React, { PureComponent } from 'react';
import ReactDOM from 'react-dom';
import { Button } from 'app/components/Buttons';

// Jogs one step for each click, or for as long as the button is held in the continuous mode.
class JogButton extends PureComponent {
    static propTypes = {
      axes: PropTypes.object.isRequired, // The direction of each axis, e.g. { X: 1, Y: -1 }
      continuous: PropTypes.bool,
      disabled: PropTypes.bool,
      actions: PropTypes.object.isRequired
    };

    node = null;

    pointerId = null;

    // React 15 does not support pointer events
    handlePointerDown = (event) => {
      const { axes, continuous, disabled, actions } = this.props;
      if (!continuous || disabled || event.button !== 0 || this.pointerId !== null) {
        return;
      }
      this.pointerId = event.pointerId;
      window.addEventListener('pointerup', this.handlePointerEnd);
      window.addEventListener('pointercancel', this.handlePointerEnd);
      window.addEventListener('blur', this.stop);
      document.addEventListener('visibilitychange', this.stop);
      actions.startJog(axes);
    };

    handlePointerEnd = (event) => {
      if (event.pointerId === this.pointerId) {
        this.stop();
      }
    };

    handleContextMenu = (event) => {
      if (this.props.continuous) {
        // A long press on a touch screen must not open the context menu
        event.preventDefault();
      }
    };

    handleClick = () => {
      const { axes, continuous, actions } = this.props;
      if (!continuous) {
        const distance = actions.getJogDistance();
        const params = {};
        Object.keys(axes).forEach(axis => {
          params[axis] = axes[axis] * distance;
        });
        actions.jog(params);
      }
    };

    stop = () => {
      if (this.pointerId === null) {
        return;
      }
      this.pointerId = null;
      window.removeEventListener('pointerup', this.handlePointerEnd);
      window.removeEventListener('pointercancel', this.handlePointerEnd);
      window.removeEventListener('blur', this.stop);
      document.removeEventListener('visibilitychange', this.stop);
      this.props.actions.stopJog();
    };

    componentDidMount() {
      this.node = ReactDOM.findDOMNode(this);
      this.node.addEventListener('pointerdown', this.handlePointerDown);
      this.node.addEventListener('contextmenu', this.handleContextMenu);
    }

    componentDidUpdate() {
      if (this.props.disabled || !this.props.continuous) {
        this.stop();
      }
    }

    componentWillUnmount() {
      this.stop();
      this.node.removeEventListener('pointerdown', this.handlePointerDown);
      this.node.removeEventListener('contextmenu', this.handleContextMenu);
    }

    render() {
      const { continuous } = this.props;

      return (
        <Button
          {...omit(this.props, ['axes', 'continuous', 'actions'])}
          btnStyle="flat"
          compact
          style={continuous ? { touchAction: 'none' } : undefined}
          onClick={this.handleClick}
        />
      );
    }
}

export default JogButton;
